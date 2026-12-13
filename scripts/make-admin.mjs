// Gives an existing, registered account the admin role.
// Usage: npm run make-admin -- you@example.com   (uses DATABASE_URL)
import pg from 'pg';
import { isLocal, setting } from './lib/env.mjs';

const email = process.argv[2]?.trim().toLowerCase();
if (!email?.includes('@')) {
  console.error('Usage: npm run make-admin -- you@example.com');
  process.exit(1);
}
const url = setting('DATABASE_URL');
const db = new pg.Client({ connectionString: url, ssl: isLocal(url) ? false : { rejectUnauthorized: false } });
await db.connect();
try {
  const { rows } = await db.query(
    `update public.profiles p set role = 'admin' from auth.users u
     where u.id = p.id and lower(u.email) = $1 and u.email_confirmed_at is not null returning p.id`,
    [email],
  );
  if (rows.length === 0) {
    console.error('No confirmed account with that email. Register on the site and enter the emailed code first.');
    process.exitCode = 1;
  } else {
    await db.query(`insert into public.audit_logs (action, entity, entity_id, meta) values ('user.make_admin', 'user', $1, '{"by":"script"}')`, [rows[0].id]);
    console.log('Done. Sign out and in again to see the admin panel.');
  }
} finally {
  await db.end();
}
