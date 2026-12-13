import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.setup.js';
import { anonClient, createUser, db, env, http, newEmail, PASSWORD, startApp } from './helpers.js';

let app: NestExpressApplication;
beforeAll(async () => (app = await startApp()));
afterAll(async () => {
  await app.close();
  await db.end();
});

/** Reads the code from the local mail catcher, as a user would read their inbox. */
async function mailedCode(email: string): Promise<string> {
  for (let attempt = 0; attempt < 60; attempt++) {
    const list = (await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json()) as { messages: { ID: string }[] };
    if (list.messages.length > 0) {
      const message = (await (await fetch(`http://127.0.0.1:54324/api/v1/message/${list.messages[0]!.ID}`)).json()) as { HTML: string };
      const code = />\s*(\d{6})\s*</.exec(message.HTML)?.[1];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('no email arrived');
}

describe('email OTP sign-up', () => {
  it('rejects a wrong code, accepts the mailed one and creates a customer profile', async () => {
    const email = newEmail();
    const client = anonClient();
    // A malicious client asks to be an admin: the metadata must be ignored.
    const signUp = await client.auth.signUp({ email, password: PASSWORD, options: { data: { full_name: 'Ali', role: 'admin' } } });
    expect(signUp.error).toBeNull();
    expect(signUp.data.session).toBeNull();

    const early = await client.auth.signInWithPassword({ email, password: PASSWORD });
    expect(early.error?.code).toBe('email_not_confirmed');

    const code = await mailedCode(email);
    const wrong = await client.auth.verifyOtp({ email, token: code === '000000' ? '111111' : '000000', type: 'email' });
    expect(wrong.error).not.toBeNull();

    const verified = await client.auth.verifyOtp({ email, token: code, type: 'email' });
    expect(verified.error).toBeNull();
    const profile = await db.query('select role, full_name from public.profiles where id = $1', [verified.data.user!.id]);
    expect(profile.rows[0]).toEqual({ role: 'customer', full_name: 'Ali' });

    // A used code cannot be replayed.
    expect((await anonClient().auth.verifyOtp({ email, token: code, type: 'email' })).error).not.toBeNull();
  });

  it('does not reveal that an email is already registered', async () => {
    const user = await createUser();
    const again = await anonClient().auth.signUp({ email: user.email, password: PASSWORD });
    expect(again.error).toBeNull();
    expect(again.data.user?.identities).toEqual([]);
  });

  it('resets a password with a mailed code', async () => {
    const user = await createUser();
    const client = anonClient();
    expect((await client.auth.resetPasswordForEmail(user.email)).error).toBeNull();
    const token = await mailedCode(user.email);
    expect((await client.auth.verifyOtp({ email: user.email, token, type: 'recovery' })).error).toBeNull();
    expect((await client.auth.updateUser({ password: 'New-pass-456' })).error).toBeNull();
    expect((await anonClient().auth.signInWithPassword({ email: user.email, password: 'New-pass-456' })).error).toBeNull();
  });

  it('refuses a weak password', async () => {
    const result = await anonClient().auth.signUp({ email: newEmail(), password: 'abc' });
    expect(result.error?.code).toBe('weak_password');
  });
});

describe('API authentication and roles', () => {
  it('rejects a missing, forged or unsigned token', async () => {
    await http(app).get('/me').expect(401);
    await http(app).get('/me').set('authorization', 'Bearer not.a.token').expect(401);
    const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    await http(app).get('/me').set('authorization', `Bearer ${part({ alg: 'none' })}.${part({ sub: 'x', aud: 'authenticated' })}.`).expect(401);
    await http(app).get('/me').set('authorization', `Bearer ${part({ alg: 'HS256' })}.${part({ sub: 'x' })}.abc`).expect(401);
  });

  it('keeps customers out of cleaner and admin routes', async () => {
    const customer = await createUser();
    for (const path of ['/admin/users', '/admin/analytics', '/admin/settings', '/admin/audit', '/cleaner/jobs', '/cleaner/earnings']) {
      await http(app, customer).get(path).expect(403);
    }
  });

  it('cannot change its own role through the profile', async () => {
    const customer = await createUser();
    await http(app, customer).patch('/me', { fullName: 'Hacker', role: 'admin' }).expect(400);
    const res = await http(app, customer).patch('/me', { fullName: 'Vali Karimov', phone: '+998 90 123-45-67' }).expect(200);
    expect(res.body).toMatchObject({ role: 'customer', fullName: 'Vali Karimov', phone: '+998901234567', email: customer.email });
  });

  it('locks out a blocked user at once, even with a valid token', async () => {
    const admin = await createUser('admin');
    const customer = await createUser();
    await http(app, admin).patch(`/admin/users/${customer.id}`, { isBlocked: true }).expect(200);
    const res = await http(app, customer).get('/me').expect(403);
    expect(res.body.code).toBe('blocked');
  });

  it('does not let an admin demote or block themselves', async () => {
    const admin = await createUser('admin');
    const res = await http(app, admin).patch(`/admin/users/${admin.id}`, { role: 'customer' }).expect(409);
    expect(res.body.code).toBe('cannot_edit_self');
  });
});

describe('health and input hardening', () => {
  it('reports liveness and readiness', async () => {
    await http(app).get('/health').expect(200);
    await http(app).get('/health/ready').expect(200);
  });

  it('answers malformed and oversized JSON cleanly', async () => {
    const bad = await http(app).post('/contact').set('content-type', 'application/json').send('{"name":');
    expect(bad.status).toBe(400);
    const big = await http(app).post('/contact', { name: 'x', contact: 'y', message: 'z'.repeat(200_000) });
    expect(big.status).toBe(413);
  });

  it('allows only configured web origins', async () => {
    const ok = await http(app).get('/health').set('origin', 'http://localhost:3000');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    const evil = await http(app).get('/health').set('origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('keeps running and answers 503 when the database is unreachable', async () => {
    const broken = await createApp({ ...env, DATABASE_URL: 'postgresql://postgres:postgres@127.0.0.1:1/postgres' });
    await broken.init();
    await http(broken).get('/health').expect(200);
    const res = await http(broken).get('/health/ready').expect(503);
    expect(res.body.code).toBe('database_unavailable');
    await broken.close();
  });
});
