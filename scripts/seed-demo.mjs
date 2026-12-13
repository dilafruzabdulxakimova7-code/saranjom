// Fills a LOCAL Supabase with clearly labelled demo accounts and orders, through the real API,
// so every screen of the three roles has something to show.
// Usage (API running on :4000, started with NODE_ENV=test to avoid the rate limit):
//   node scripts/seed-demo.mjs
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));
const { createClient } = require('@supabase/supabase-js');
const pg = require('pg');

const env = (file, name) => new RegExp(`^${name}=(.+)$`, 'm').exec(readFileSync(path.join(root, file), 'utf8'))?.[1].trim();
const url = env('apps/api/.env', 'SUPABASE_URL');
const databaseUrl = env('apps/api/.env', 'DATABASE_URL');
if (![url, databaseUrl].every((value) => /127\.0\.0\.1|localhost/.test(value ?? ''))) {
  throw new Error('Demo data goes only into a local Supabase.');
}
const API = process.env.API_URL ?? 'http://localhost:4000';
export const DEMO_PASSWORD = 'Demo-pass-123';

const admin = createClient(url, env('apps/api/.env', 'SUPABASE_SECRET_KEY'), { auth: { persistSession: false } });
const db = new pg.Pool({ connectionString: databaseUrl, max: 2 });

const PEOPLE = {
  admin: ['demo.admin@saranjom.test', 'Aziz Rahimov (demo)', 'admin'],
  customer: ['demo.mijoz@saranjom.test', 'Dilnoza Karimova (demo)', 'customer'],
  customer2: ['demo.mijoz2@saranjom.test', 'Jasur Aliyev (demo)', 'customer'],
  customer3: ['demo.mijoz3@saranjom.test', 'Nodira Yusupova (demo)', 'customer'],
  cleaner: ['demo.tozalovchi@saranjom.test', 'Malika Tosheva (demo)', 'cleaner'],
  cleaner2: ['demo.tozalovchi2@saranjom.test', 'Sardor Umarov (demo)', 'cleaner'],
  applicant: ['demo.nomzod@saranjom.test', 'Kamola Ismoilova (demo)', 'customer'],
};

async function person(key) {
  const [email, fullName, role] = PEOPLE[key];
  const found = await db.query('select id from auth.users where email = $1', [email]);
  let id = found.rows[0]?.id;
  if (!id) {
    const { data, error } = await admin.auth.admin.createUser({ email, password: DEMO_PASSWORD, email_confirm: true, user_metadata: { full_name: fullName } });
    if (error) throw error;
    id = data.user.id;
  }
  await db.query('update public.profiles set role = $2, full_name = $3, phone = coalesce(phone, $4) where id = $1', [id, role, fullName, `+99890${String(Math.abs(hash(email)) % 10_000_000).padStart(7, '0')}`]);
  const client = createClient(url, env('apps/web/.env.local', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'), { auth: { persistSession: false } });
  const session = await client.auth.signInWithPassword({ email, password: DEMO_PASSWORD });
  if (session.error) throw session.error;
  return { id, email, role, token: session.data.session.access_token };
}

const hash = (text) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);

async function call(user, method, route, body) {
  const headers = { authorization: `Bearer ${user.token}` };
  if (body && !(body instanceof FormData)) headers['content-type'] = 'application/json';
  const response = await fetch(`${API}${route}`, { method, headers, body: body instanceof FormData ? body : body && JSON.stringify(body) });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${route} -> ${response.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

const photo = (name) => {
  const form = new FormData();
  form.append('file', new Blob([readFileSync(path.join(root, `apps/web/public/images/${name}-960.webp`))], { type: 'image/webp' }), `${name}.webp`);
  return form;
};

/** Tashkent wall-clock time `days` from today, as the web app sends it. */
const slot = (days, hour) => `${new Date(Date.now() + 5 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10)}T${String(hour).padStart(2, '0')}:00:00+05:00`;

const services = (await db.query('select slug, base_price, price_per_room, price_per_bathroom from public.services where is_active')).rows;
const extras = new Map((await db.query('select slug, price from public.service_extras where is_active')).rows.map((e) => [e.slug, Number(e.price)]));
const areas = (await db.query("select id, slug, surcharge from public.areas where is_active and slug not like 't-%' and slug not like 'e2e-%' order by sort")).rows;
const area = (slug) => areas.find((a) => a.slug === slug);

async function address(user, label, areaSlug, street) {
  const list = await call(user, 'GET', '/addresses');
  const existing = list.find((a) => a.label === label);
  if (existing) return { id: existing.id, surcharge: Number(area(areaSlug).surcharge) };
  const created = await call(user, 'POST', '/addresses', { label, areaId: area(areaSlug).id, street, apartment: '12', notes: 'Demo manzil' });
  return { id: created.id, surcharge: Number(area(areaSlug).surcharge) };
}

async function order(customer, addr, { serviceSlug = 'standard', rooms = 2, bathrooms = 1, extraSlugs = [], days = 3, hour = 10, paymentMethod = 'cash', note = 'Demo buyurtma' }) {
  const s = services.find((x) => x.slug === serviceSlug);
  const total =
    Number(s.base_price) + rooms * Number(s.price_per_room) + bathrooms * Number(s.price_per_bathroom) +
    extraSlugs.reduce((sum, e) => sum + extras.get(e), 0) + addr.surcharge;
  return call(customer, 'POST', '/bookings', {
    serviceSlug, rooms, bathrooms, extraSlugs, addressId: addr.id, scheduledAt: slot(days, hour), paymentMethod, note,
    expectedTotal: total, idempotencyKey: randomUUID(),
  });
}

/** Moves an order into the past so history and charts have dates. Local demo data only. */
const backdate = (id, daysAgo, hour) =>
  db.query(
    `update public.bookings set
       scheduled_at = x.at, ends_at = x.at + make_interval(mins => duration_minutes), created_at = x.at - interval '2 day'
     from (select (date_trunc('day', now() at time zone 'Asia/Tashkent') - make_interval(days => $2) + make_interval(hours => $3)) at time zone 'Asia/Tashkent' as at) x
     where id = $1`,
    [id, daysAgo, hour],
  );

const stamp = (id) =>
  db.query(
    `update public.bookings set accepted_at = case when accepted_at is null then null else created_at + interval '1 hour' end,
       started_at = case when started_at is null then null else scheduled_at end,
       completed_at = case when completed_at is null then null else ends_at end,
       cancelled_at = case when cancelled_at is null then null else created_at + interval '3 hour' end
     where id = $1`,
    [id],
  );
const restamp = async (id) => {
  await stamp(id);
  await db.query(`update public.booking_events e set created_at = b.created_at + (row.n * interval '1 minute')
    from public.bookings b, (select id, row_number() over (order by id) n from public.booking_events where booking_id = $1) row
    where e.booking_id = b.id and b.id = $1 and row.id = e.id`, [id]);
  await db.query('update public.payments p set created_at = b.scheduled_at from public.bookings b where p.booking_id = b.id and b.id = $1', [id]);
  await db.query('update public.reviews r set created_at = b.ends_at from public.bookings b where r.booking_id = b.id and b.id = $1', [id]);
};

const already = await db.query("select count(*)::int as n from public.bookings b join auth.users u on u.id = b.customer_id where u.email like 'demo.%@saranjom.test'");
const users = {};
for (const key of Object.keys(PEOPLE)) users[key] = await person(key);

for (const [key, about, years, areaSlugs] of [
  ['cleaner', 'Besh yildan beri uy tozalash bilan shug‘ullanaman. (demo)', 5, ['yunusobod', 'mirzo-ulugbek', 'mirobod', 'chilonzor']],
  ['cleaner2', 'Ta’mirdan keyingi tozalash bo‘yicha tajribam bor. (demo)', 3, ['yunusobod', 'chilonzor', 'sergeli']],
]) {
  const id = users[key].id;
  await db.query('insert into public.cleaner_profiles (user_id, bio, experience_years) values ($1, $2, $3) on conflict (user_id) do nothing', [id, about, years]);
  await db.query('insert into public.cleaner_areas (cleaner_id, area_id) select $1, unnest($2::uuid[]) on conflict do nothing', [id, areaSlugs.map((s) => area(s).id)]);
  await db.query(
    `insert into public.cleaner_schedule (cleaner_id, weekday, start_time, end_time)
     select $1, d, '09:00', '18:00' from generate_series(1, 6) d on conflict do nothing`,
    [id],
  );
}

if (already.rows[0].n > 0) {
  console.log('Demo orders already exist; accounts refreshed.');
  await db.end();
  process.exit(0);
}

const home = {
  customer: await address(users.customer, 'Uy', 'yunusobod', 'Amir Temur ko‘chasi, 107'),
  customer2: await address(users.customer2, 'Uy', 'chilonzor', 'Bunyodkor shoh ko‘chasi, 14'),
  customer3: await address(users.customer3, 'Ofis', 'mirzo-ulugbek', 'Mustaqillik shoh ko‘chasi, 59'),
};
await address(users.customer, 'Ota-onam', 'mirobod', 'Shahrisabz ko‘chasi, 3');

const reviews = ['Juda toza qoldi, rahmat!', 'Vaqtida keldi, ishidan mamnunman.', 'Oshxona yaltirab ketdi.', 'Hammasi yaxshi, faqat derazaga biroz ko‘proq vaqt kerak edi.', 'Keyingi safar ham buyurtma beraman.', ''];
const kinds = ['standard', 'standard', 'deep', 'standard', 'move-in-out', 'office', 'after-renovation', 'deep'];

/** One finished job `daysAgo` days back. */
async function finished(n, daysAgo, customerKey, cleanerKey) {
  const customer = users[customerKey];
  const cleaner = users[cleanerKey];
  const paymentMethod = n % 9 === 4 ? 'test_card' : 'cash';
  const booking = await order(customer, home[customerKey], {
    serviceSlug: kinds[n % kinds.length], rooms: 1 + (n % 4), bathrooms: 1 + (n % 2),
    extraSlugs: n % 3 === 0 ? ['windows'] : n % 5 === 0 ? ['oven', 'fridge'] : [], days: 3, hour: 10, paymentMethod,
  });
  if (paymentMethod === 'test_card') {
    const checkout = await call(customer, 'POST', `/payments/checkout/${booking.id}`);
    await call(customer, 'POST', `/payments/${checkout.paymentId ?? checkout.id}/simulate`, { outcome: 'paid' }).catch((e) => console.warn(e.message));
  }
  await call(users.admin, 'POST', `/admin/bookings/${booking.id}/assign`, { cleanerId: cleaner.id });
  await call(cleaner, 'POST', `/cleaner/jobs/${booking.id}/accept`);
  await backdate(booking.id, daysAgo, 9 + (n % 6));
  await call(cleaner, 'POST', `/cleaner/jobs/${booking.id}/photos/before`, photo('process-before'));
  await call(cleaner, 'POST', `/cleaner/jobs/${booking.id}/start`);
  await call(cleaner, 'POST', `/cleaner/jobs/${booking.id}/photos/after`, photo('process-after'));
  await call(cleaner, 'POST', `/cleaner/jobs/${booking.id}/complete`);
  if (n % 4 !== 3) {
    const comment = reviews[n % reviews.length];
    await call(customer, 'POST', `/bookings/${booking.id}/review`, { rating: n % 7 === 3 ? 4 : 5, ...(comment ? { comment } : {}) });
  }
  await restamp(booking.id);
  return booking;
}

const days = [58, 55, 51, 47, 44, 40, 37, 33, 30, 27, 24, 21, 19, 16, 14, 12, 10, 9, 7, 6, 5, 4, 3, 2, 1, 1];
let last;
for (const [n, daysAgo] of days.entries()) {
  last = await finished(n, daysAgo, ['customer', 'customer2', 'customer3'][n % 3], n % 3 === 2 ? 'cleaner2' : 'cleaner');
}
const mine = await finished(3, 8, 'customer', 'cleaner');
await call(users.customer, 'POST', `/bookings/${mine.id}/complaints`, { subject: 'Balkon unutilib qoldi', body: 'Balkon burchagida chang qolgan, ko‘rib bering. (demo)' });

for (const [days_, customerKey] of [[20, 'customer2'], [6, 'customer']]) {
  const booking = await order(users[customerKey], home[customerKey], { days: 5 });
  await call(users[customerKey], 'POST', `/bookings/${booking.id}/cancel`, { reason: 'Rejam o‘zgardi (demo)' });
  await backdate(booking.id, days_, 12);
  await restamp(booking.id);
}

// Live orders in every state.
const running = await order(users.customer, home.customer, { serviceSlug: 'deep', rooms: 3, bathrooms: 1, extraSlugs: ['windows'], days: 3, hour: 9 });
await call(users.cleaner, 'POST', `/cleaner/jobs/${running.id}/accept`);
await db.query(`update public.bookings set scheduled_at = now() - interval '40 minute', ends_at = now() + make_interval(mins => duration_minutes - 40) where id = $1`, [running.id]);
await call(users.cleaner, 'POST', `/cleaner/jobs/${running.id}/photos/before`, photo('process-before'));
await call(users.cleaner, 'POST', `/cleaner/jobs/${running.id}/start`);
await call(users.customer, 'POST', `/bookings/${running.id}/messages`, { body: 'Assalomu alaykum, balkon eshigi ochiq. (demo)', clientMessageId: randomUUID() });
await call(users.cleaner, 'POST', `/bookings/${running.id}/messages`, { body: 'Vaalaykum assalom, tushunarli, avval oshxonadan boshladim.', clientMessageId: randomUUID() });

const accepted = await order(users.customer, home.customer, { days: 1, hour: 14, extraSlugs: ['fridge'] });
await call(users.cleaner, 'POST', `/cleaner/jobs/${accepted.id}/accept`);
await call(users.customer, 'POST', `/bookings/${accepted.id}/messages`, { body: 'Ertaga kirish eshigida kod 25 (demo).', clientMessageId: randomUUID() });

await order(users.customer, home.customer, { serviceSlug: 'standard', days: 6, hour: 11 });
await order(users.customer2, home.customer2, { serviceSlug: 'move-in-out', rooms: 3, days: 2, hour: 10 });
const offered = await order(users.customer3, home.customer3, { serviceSlug: 'office', rooms: 4, days: 4, hour: 9 });
await call(users.admin, 'POST', `/admin/bookings/${offered.id}/assign`, { cleanerId: users.cleaner.id });

await call(users.applicant, 'POST', '/cleaner-application', {
  fullName: 'Kamola Ismoilova (demo)', phone: '+998901112233', experienceYears: 2,
  about: 'Mehmonxonada ikki yil ishlaganman, tartibni yaxshi ko‘raman. (demo)', areaIds: [area('chilonzor').id],
});
await fetch(`${API}/contact`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ name: 'Bobur (demo)', contact: '+998 90 123 45 67', message: 'Haftalik tozalash uchun chegirma bormi?' }),
});

console.log(`Demo data ready. Password for all demo accounts: ${DEMO_PASSWORD}`);
for (const [email, , role] of Object.values(PEOPLE)) console.log(`  ${role.padEnd(8)} ${email}`);
console.log(`Latest finished job: ${last.id}`);
await db.end();
