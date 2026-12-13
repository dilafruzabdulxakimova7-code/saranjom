import { Global, Inject, Injectable, Logger, Module, type OnModuleDestroy } from '@nestjs/common';
import pg from 'pg';
import { ENV, type Env } from '../config/env.js';

pg.types.setTypeParser(20, Number); // int8: money and ids stay far below 2^53
pg.types.setTypeParser(1700, Number); // numeric

export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  one<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
}
export interface Tx extends Queryable {
  /** Runs only if the transaction commits (notifications, pushes). */
  afterCommit(fn: () => void): void;
}

function sslFor(env: Env): pg.PoolConfig['ssl'] {
  const host = new URL(env.DATABASE_URL).hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === 'db') return false;
  // With the CA certificate the server identity is verified; without it the link is only encrypted.
  return env.DATABASE_CA_CERT ? { ca: env.DATABASE_CA_CERT } : { rejectUnauthorized: false };
}

@Injectable()
export class Db implements Queryable, OnModuleDestroy {
  private readonly logger = new Logger('Db');
  private readonly pool: pg.Pool;

  constructor(@Inject(ENV) env: Env) {
    this.pool = new pg.Pool({
      connectionString: env.DATABASE_URL,
      ssl: sslFor(env),
      max: 8,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      statement_timeout: 15_000,
    });
    // An idle connection dropped by the network must not crash the process.
    this.pool.on('error', (error) => this.logger.warn(`idle connection error: ${error.message}`));
  }

  async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    const result = await this.pool.query(sql, params);
    return result.rows as T[];
  }

  async one<T>(sql: string, params: unknown[] = []): Promise<T | null> {
    return (await this.query<T>(sql, params))[0] ?? null;
  }

  async tx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    const hooks: (() => void)[] = [];
    const tx: Tx = {
      query: async <R>(sql: string, params: unknown[] = []) => (await client.query(sql, params)).rows as R[],
      one: async <R>(sql: string, params: unknown[] = []) => ((await client.query(sql, params)).rows[0] as R) ?? null,
      afterCommit: (hook) => hooks.push(hook),
    };
    let broken = false;
    try {
      await client.query('begin');
      const result = await fn(tx);
      await client.query('commit');
      hooks.forEach((hook) => hook());
      return result;
    } catch (error) {
      await client.query('rollback').catch(() => (broken = true));
      throw error;
    } finally {
      client.release(broken);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}

@Global()
@Module({ providers: [Db], exports: [Db] })
export class DbModule {}
