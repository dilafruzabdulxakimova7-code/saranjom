import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUser, db, http, startApp } from './helpers.js';

/** Walks every route the API publishes, so a new endpoint cannot be left unprotected by accident. */
let app: NestExpressApplication;
let routes: { method: 'get' | 'post' | 'put' | 'patch' | 'delete'; path: string; url: string }[];

const PUBLIC = [
  'get /health', 'get /health/ready', 'post /contact', 'post /payments/webhooks/{provider}',
  'get /public/cleaners', 'get /public/testimonials',
];

beforeAll(async () => {
  app = await startApp();
  const document = (await http(app).get('/docs-json').expect(200)).body as { paths: Record<string, Record<string, unknown>> };
  routes = Object.entries(document.paths).flatMap(([path, methods]) =>
    Object.keys(methods).map((method) => ({
      method: method as 'get',
      path,
      url: path.replace('{kind}', 'before').replace('{provider}', 'test_card').replace(/\{[^}]+\}/g, '00000000-0000-4000-8000-000000000000'),
    })),
  );
});
afterAll(async () => {
  await app.close();
  await db.end();
});

describe('authorization of every route', () => {
  it('rejects anonymous callers everywhere except the listed public routes', async () => {
    expect(routes.length).toBeGreaterThan(40);
    const open: string[] = [];
    for (const route of routes) {
      if (PUBLIC.includes(`${route.method} ${route.path}`)) continue;
      const response = await http(app)[route.method](route.url);
      if (response.status !== 401) open.push(`${route.method} ${route.path} -> ${response.status}`);
    }
    expect(open).toEqual([]);
  });

  it('keeps a customer out of every admin and cleaner route', async () => {
    const customer = await createUser();
    const staff = routes.filter((r) => r.path.startsWith('/admin/') || r.path.startsWith('/cleaner/'));
    expect(staff.length).toBeGreaterThan(20);
    const open: string[] = [];
    for (const route of staff) {
      const response = await http(app, customer)[route.method](route.url);
      if (response.status !== 403) open.push(`${route.method} ${route.path} -> ${response.status}`);
    }
    expect(open).toEqual([]);
  });

  it('has row level security on every table', async () => {
    const { rows } = await db.query(`select tablename from pg_tables where schemaname = 'public' and not rowsecurity`);
    expect(rows).toEqual([]);
  });

  it('gives browsers no right to write any table', async () => {
    const { rows } = await db.query(
      `select grantee, table_name, privilege_type from information_schema.role_table_grants
       where table_schema = 'public' and grantee in ('anon', 'authenticated') and privilege_type <> 'SELECT'`,
    );
    expect(rows).toEqual([]);
  });
});
