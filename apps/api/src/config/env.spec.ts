import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

const base = {
  SUPABASE_URL: 'https://example.supabase.co/',
  SUPABASE_SECRET_KEY: 'sb_secret_example_value',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/postgres',
};

describe('loadEnv', () => {
  it('keeps the API reference page off in production unless asked for', () => {
    expect(loadEnv({ ...base, NODE_ENV: 'production' }).SWAGGER_ENABLED).toBe(false);
    expect(loadEnv({ ...base, NODE_ENV: 'production', SWAGGER_ENABLED: 'true' }).SWAGGER_ENABLED).toBe(true);
    expect(loadEnv({ ...base, NODE_ENV: 'development' }).SWAGGER_ENABLED).toBe(true);
  });

  it('treats a variable left empty in the hosting dashboard as not set', () => {
    const env = loadEnv({ ...base, VAPID_SUBJECT: '', DATABASE_CA_CERT: '', PAYMENTS_WEBHOOK_SECRET: '' });
    expect(env.VAPID_SUBJECT).toBe('mailto:admin@example.com');
    expect(env.DATABASE_CA_CERT).toBeUndefined();
    expect(env.PAYMENTS_WEBHOOK_SECRET.length).toBeGreaterThan(30);
  });

  it('names what is missing without printing any value', () => {
    expect(() => loadEnv({ DATABASE_URL: 'mysql://secret-password' })).toThrow(/SUPABASE_URL, SUPABASE_SECRET_KEY, DATABASE_URL/);
    expect(() => loadEnv({ DATABASE_URL: 'mysql://secret-password' })).not.toThrow(/secret-password/);
  });
});
