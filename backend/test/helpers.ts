import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import pg from 'pg';
import request from 'supertest';
import { createApp } from '../src/app.setup.js';
import { loadEnv } from '../src/config/env.js';

process.loadEnvFile(new URL('../.env', import.meta.url));
export const env = loadEnv({ ...process.env, NODE_ENV: 'test', PAYMENTS_TEST_MODE: 'true' });

// These tests create and change data: never point them at a hosted project.
if (!/127\.0\.0\.1|localhost/.test(env.DATABASE_URL) || !/127\.0\.0\.1|localhost/.test(env.SUPABASE_URL)) {
  throw new Error('Integration tests run only against a local Supabase');
}

const publishableKey = /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=(.+)/.exec(
  readFileSync(new URL('../../frontend/.env.local', import.meta.url), 'utf8'),
)![1]!.trim();

const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const anonClient = () => createClient(env.SUPABASE_URL, publishableKey, options);
export const adminClient = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, options);
export const db = new pg.Pool({ connectionString: env.DATABASE_URL, max: 4 });

export async function startApp(): Promise<NestExpressApplication> {
  const app = await createApp(env);
  await app.init();
  return app;
}

export interface TestUser {
  id: string;
  email: string;
  token: string;
  client: SupabaseClient;
}

export const PASSWORD = 'Test-pass-123';
export const newEmail = () => `t-${randomUUID().slice(0, 12)}@example.test`;

export async function createUser(role: 'customer' | 'cleaner' | 'admin' = 'customer', areaId?: string): Promise<TestUser> {
  const email = newEmail();
  const { data, error } = await adminClient.auth.admin.createUser({
    email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: `Test ${role}` },
  });
  if (error) throw error;
  const id = data.user.id;
  await db.query('update public.profiles set role = $2 where id = $1', [id, role]);
  if (role === 'cleaner') {
    await db.query('insert into public.cleaner_profiles (user_id) values ($1)', [id]);
    if (areaId) await db.query('insert into public.cleaner_areas (cleaner_id, area_id) values ($1, $2)', [id, areaId]);
  }
  const client = anonClient();
  const signedIn = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (signedIn.error) throw signedIn.error;
  return { id, email, token: signedIn.data.session.access_token, client };
}

export function http(app: NestExpressApplication, user?: TestUser) {
  const server = app.getHttpServer();
  const auth = (r: request.Test) => (user ? r.set('authorization', `Bearer ${user.token}`) : r);
  return {
    get: (url: string) => auth(request(server).get(url)),
    post: (url: string, body?: object) => auth(request(server).post(url)).send(body),
    put: (url: string, body?: object) => auth(request(server).put(url)).send(body),
    patch: (url: string, body?: object) => auth(request(server).patch(url)).send(body),
    delete: (url: string) => auth(request(server).delete(url)),
    upload: (url: string, data: Buffer, name = 'a.jpg') => auth(request(server).post(url)).attach('file', data, name),
  };
}

/** A district of its own, so cleaners and open jobs of other test runs cannot interfere. */
export async function privateArea(): Promise<string> {
  const slug = `t-${randomUUID().slice(0, 8)}`;
  return (await db.query('insert into public.areas (slug, name_uz, name_ru) values ($1, $1, $1) returning id', [slug])).rows[0].id;
}

/** Tashkent 10:00 (or another hour) `days` from now, as the web app sends it. */
export function slot(days: number, hour = 10): string {
  const day = new Date(Date.now() + 5 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);
  return `${day}T${String(hour).padStart(2, '0')}:00:00+05:00`;
}

export async function addAddress(app: NestExpressApplication, user: TestUser, area: string): Promise<string> {
  const res = await http(app, user).post('/addresses', { label: 'Uy', areaId: area, street: 'Amir Temur 1' }).expect(201);
  return res.body.id;
}

/** standard service, 2 rooms, 1 bathroom: 100 000 + 2*40 000 + 30 000 = 210 000 so'm */
export const PRICE = 210_000;
export const order = (addressId: string, extra: object = {}) => ({
  serviceSlug: 'standard', rooms: 2, bathrooms: 1, extraSlugs: [], addressId, scheduledAt: slot(3),
  paymentMethod: 'cash', note: 'code 1234', expectedTotal: PRICE, idempotencyKey: randomUUID(), ...extra,
});

export const JPEG = (tag: string) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(`test image ${tag}`.padEnd(64, '.'))]);
