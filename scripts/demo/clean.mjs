// Removes what the demo accounts own from a LOCAL database, and nothing else.
//   npm run demo:clean            lists what would be removed
//   npm run demo:clean -- --yes   removes it
// Accounts are picked by the exact addresses in data.mjs, never by a pattern.
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
import { localSettings, readWebEnv, writeWebEnv } from './context.mjs';
import { ACCOUNTS, CONTACT_MESSAGES } from './data.mjs';
import { HOSTED } from './mode.mjs';
import { withoutSettings } from './web-env.mjs';

const settings = localSettings();
const confirmed = process.argv.includes('--yes');
const db = new pg.Client({ connectionString: settings.databaseUrl, ssl: HOSTED ? { rejectUnauthorized: false } : false });
const supabase = createClient(settings.supabaseUrl, settings.secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
const q = async (sql, params) => (await db.query(sql, params)).rows;
const column = async (sql, params) => (await q(sql, params)).map((row) => Object.values(row)[0]);

async function clean() {
  const demo = await column('select id from auth.users where lower(email) = any($1)', [ACCOUNTS.map((a) => a.email)]);
  // A demo cleaner who did a job for somebody else stays: that customer's history is not ours to cut.
  const kept = await column(
    `select distinct cleaner_id from public.bookings
     where cleaner_id = any($1::uuid[]) and customer_id <> all($1::uuid[]) and status in ('completed', 'cancelled')`,
    [demo],
  );
  const going = demo.filter((id) => !kept.includes(id));
  // Orders are chosen by their customer only. A kept account keeps its own orders too.
  const bookings = await column('select id from public.bookings where customer_id = any($1::uuid[])', [going]);
  const released = await column(
    `select id from public.bookings where cleaner_id = any($1::uuid[]) and customer_id <> all($2::uuid[]) and status in ('pending', 'accepted', 'in_progress')`,
    [going, going],
  );

  console.log(`Demo accounts: ${going.length}. Their orders: ${bookings.length}.`);
  if (released.length) console.log(`Other people's open orders held by a demo cleaner, which go back to "waiting": ${released.length}.`);
  if (kept.length) console.log(`Demo cleaners kept because they worked for a non-demo customer: ${kept.length}.`);
  if (!going.length) return console.log('Nothing to remove.');
  if (!confirmed) return console.log('Nothing was changed. To remove: npm run demo:clean -- --yes');

  const photos = await column('select storage_path from public.booking_photos where booking_id = any($1::uuid[]) or uploaded_by = any($2::uuid[])', [bookings, going]);
  const documents = await column('select storage_path from public.cleaner_documents where user_id = any($1::uuid[])', [going]);

  await db.query('begin');
  try {
    await q(
      `update public.bookings set status = 'pending', cleaner_id = null, accepted_at = null, started_at = null where id = any($1::uuid[])`,
      [released],
    );
    await q(`delete from public.notifications where data->>'bookingId' = any($1::text[])`, [bookings]);
    await q('delete from public.messages where sender_id = any($1::uuid[])', [going]);
    await q('delete from public.booking_photos where uploaded_by = any($1::uuid[])', [going]);
    await q('delete from public.complaints where author_id = any($1::uuid[])', [going]);
    await q('delete from public.bookings where id = any($1::uuid[])', [bookings]); // events, photos, reviews, payments cascade
    for (const m of CONTACT_MESSAGES) await q('delete from public.contact_messages where contact = $1 and message = $2', [m.contact, m.message]);
    await q('delete from public.audit_logs where actor_id = any($1::uuid[])', [going]);
    await db.query('commit');
  } catch (error) {
    await db.query('rollback');
    throw error;
  }

  for (const [bucket, paths] of [['booking-photos', photos], ['cleaner-documents', documents]]) {
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await supabase.storage.from(bucket).remove(paths.slice(i, i + 100));
      if (error) console.warn(`Some files in ${bucket} could not be removed: ${error.message}`);
    }
  }
  // Removing the sign-in removes the profile and everything that hangs from it.
  for (const id of going) {
    const { error } = await supabase.auth.admin.deleteUser(id);
    if (error) throw error;
  }

  const env = readWebEnv();
  if (env !== null) {
    writeWebEnv(withoutSettings(env, ['NEXT_PUBLIC_DEMO_LOGIN', 'NEXT_PUBLIC_DEMO_ADMIN_PASSWORD', 'NEXT_PUBLIC_DEMO_CUSTOMER_PASSWORD', 'NEXT_PUBLIC_DEMO_CLEANER_PASSWORD']));
  }
  console.log('Demo data removed. Restart the website to hide the demo sign-in buttons.');
}

try {
  await db.connect();
  await clean();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
