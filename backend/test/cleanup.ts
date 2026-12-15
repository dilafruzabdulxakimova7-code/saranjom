import pg from 'pg';

/** Tests make districts of their own. Switch them off afterwards so they never show up in the app. */
export async function teardown(): Promise<void> {
  process.loadEnvFile(new URL('../.env', import.meta.url));
  const url = process.env.DATABASE_URL ?? '';
  if (!/127\.0\.0\.1|localhost/.test(url)) return;
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  await db.query(`update public.areas set is_active = false where slug ~ '^t-[0-9a-f]{8}$' and is_active`);
  await db.end();
}
