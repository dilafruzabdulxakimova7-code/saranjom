import { describe, expect, it } from 'vitest';
import { assertDemoTarget } from './guard.mjs';

const local = {
  supabaseUrl: 'http://127.0.0.1:54321',
  databaseUrl: 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
  nodeEnv: 'development',
};
const rejects = (change) => expect(() => assertDemoTarget({ ...local, ...change })).toThrow(/demo/i);

describe('demo data goes only into a local development database', () => {
  it('accepts the local Supabase stack, by address or by name', () => {
    expect(() => assertDemoTarget(local)).not.toThrow();
    expect(() => assertDemoTarget({ ...local, supabaseUrl: 'http://localhost:54321', databaseUrl: 'postgres://postgres:x@localhost:54322/postgres' })).not.toThrow();
    expect(() => assertDemoTarget({ ...local, supabaseUrl: 'http://[::1]:54321', databaseUrl: 'postgresql://postgres:x@[::1]:54322/postgres' })).not.toThrow();
  });

  it('refuses a hosted project or database', () => {
    rejects({ supabaseUrl: 'https://abcd.supabase.co' });
    rejects({ databaseUrl: 'postgresql://postgres.abcd:x@aws-0-eu.pooler.supabase.com:5432/postgres' });
  });

  it('refuses production even on this machine', () => {
    rejects({ nodeEnv: 'production' });
  });

  it('is not fooled by "localhost" somewhere else in the address', () => {
    rejects({ databaseUrl: 'postgresql://postgres:localhost@db.example.com:5432/postgres' });
    rejects({ databaseUrl: 'postgresql://postgres:x@localhost.example.com:5432/postgres' });
    rejects({ supabaseUrl: 'https://127.0.0.1.example.com' });
    rejects({ databaseUrl: 'postgresql://postgres:x@localhost:5432/postgres?host=db.example.com' });
    rejects({ databaseUrl: 'postgresql://postgres:x@localhost:5432/postgres?hostaddr=10.0.0.5' });
  });

  it('refuses when an address is missing or unreadable', () => {
    rejects({ supabaseUrl: undefined });
    rejects({ databaseUrl: 'not an address' });
  });

  it('never repeats the address, which holds a password', () => {
    expect(() => assertDemoTarget({ ...local, databaseUrl: 'postgresql://postgres:s3cret@db.example.com/postgres' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('s3cret') }),
    );
  });
});
