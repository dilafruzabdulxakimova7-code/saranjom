// Fills a LOCAL Supabase with the demo world described in demo/data.mjs, through the real API, so
// every screen of the three roles has something to show. Safe to run again: it adds what is missing
// and does not move an order backwards after somebody has worked on it.
//   npm run demo:seed     build the API, then fill or top up the local database
//   npm run demo:check    check settings and the dataset; connects to nothing
//   npm run demo:clean    remove what the demo accounts own
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { computeQuote } from '@saranjom/shared';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
import { documentImage, roomPhoto } from './demo/art.mjs';
import { localSettings, readWebEnv, writeWebEnv } from './demo/context.mjs';
import {
  ACCOUNTS, ADDRESSES, ANNOUNCEMENT, APPLICATIONS, CLEANERS, CONTACT_MESSAGES, DOCUMENTS, FAVORITES, MAIN, ORDERS, PASSWORDS,
  stableUuid, timeline,
} from './demo/data.mjs';
import { HOSTED } from './demo/mode.mjs';
import { withSettings } from './demo/web-env.mjs';
import { root } from './lib/env.mjs';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const apiMain = fileURLToPath(new URL('backend/dist/main.js', root));

const settings = localSettings();
const webEnv = readWebEnv();
const publishableKey = HOSTED
  ? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
  : /^NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=(.+)$/m.exec(webEnv ?? '')?.[1].trim();
if (!publishableKey) throw new Error(HOSTED ? 'Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (the sb_publishable_ key of the hosted project).' : 'frontend/.env.local is missing. Run: npm run env:local');

if (process.argv.includes('--check')) {
  console.log(`Settings point at this computer only: ok`);
  console.log(`Dataset: ${ACCOUNTS.length} accounts, ${ORDERS.length} orders, ${ADDRESSES.length} addresses`);
  console.log(`API build: ${existsSync(apiMain) ? 'present' : 'missing (npm run demo:seed builds it)'}`);
  console.log('Nothing was connected to or changed.');
  process.exit(0);
}

const db = new pg.Pool({ connectionString: settings.databaseUrl, max: 3, ssl: HOSTED ? { rejectUnauthorized: false } : false });
const q = async (sql, params) => (await db.query(sql, params)).rows;
const one = async (sql, params) => (await q(sql, params))[0];
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };
const supabaseAdmin = createClient(settings.supabaseUrl, settings.secretKey, clientOptions);
const created = { accounts: 0, orders: 0, messages: 0 };

/** Our own copy of the API on a free port: no running server is touched and no rate limit applies. */
async function startApi() {
  if (!existsSync(apiMain)) throw new Error('The API is not built. Run: npm run demo:seed');
  const port = await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
  const child = spawn(process.execPath, ['--env-file-if-exists=.env', apiMain], {
    cwd: fileURLToPath(new URL('backend/', root)),
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'test',
      SUPABASE_URL: settings.supabaseUrl,
      SUPABASE_SECRET_KEY: settings.secretKey,
      DATABASE_URL: settings.databaseUrl,
      PAYMENTS_TEST_MODE: 'true',
      // Seeding sends no push messages anywhere.
      VAPID_PUBLIC_KEY: '',
      VAPID_PRIVATE_KEY: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => (log = (log + chunk).slice(-3000)));
  const url = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 120 && child.exitCode === null; attempt++) {
    const ready = await fetch(`${url}/health/ready`).then((r) => r.ok, () => false);
    if (ready) return { url, stop: () => child.kill() };
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  child.kill();
  throw new Error(`The API did not become ready:\n${log}`);
}

let api;
async function call(user, method, route, body) {
  const headers = user ? { authorization: `Bearer ${user.token}` } : {};
  if (body && !(body instanceof FormData)) headers['content-type'] = 'application/json';
  const response = await fetch(`${api.url}${route}`, { method, headers, body: body instanceof FormData ? body : body && JSON.stringify(body) });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${route} -> ${response.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

const upload = (user, route, bytes) => {
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: 'image/webp' }), 'demo.webp');
  return call(user, 'POST', route, form);
};

async function ensureAccount(account) {
  let id = (await one('select id from auth.users where lower(email) = $1', [account.email]))?.id;
  // A second run puts the published password back, so the documents stay true.
  const attributes = { password: account.password, email_confirm: true, user_metadata: { full_name: account.name } };
  if (id) {
    const { error } = await supabaseAdmin.auth.admin.updateUserById(id, attributes);
    if (error) throw error;
  } else {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({ email: account.email, ...attributes });
    if (error) throw error;
    id = data.user.id;
    created.accounts++;
  }
  await q('update public.profiles set full_name = $2, phone = coalesce(phone, $3), is_blocked = false where id = $1', [id, account.name, account.phone]);
  // The admin role is given here, by a trusted script, never through sign-up.
  if (account.email === MAIN.admin || account.email === MAIN.customer) await q('update public.profiles set role = $2 where id = $1', [id, account.role]);

  const session = await createClient(settings.supabaseUrl, publishableKey, clientOptions).auth.signInWithPassword({ email: account.email, password: account.password });
  if (session.error) throw session.error;
  return { ...account, id, token: session.data.session.access_token };
}

/** A cleaner goes the same way as a real one: applies, is approved, then fills in the profile. */
async function ensureCleaner(cleaner, user, adminUser, areas, services) {
  const areaIds = cleaner.areas.map((slug) => areas.get(slug).id);
  const { role } = await one('select role from public.profiles where id = $1', [user.id]);
  if (role !== 'cleaner') {
    const pending = () => one(`select id from public.cleaner_applications where user_id = $1 and status = 'pending'`, [user.id]);
    if (!(await pending())) {
      await call(user, 'POST', '/cleaner-application', { fullName: user.name, phone: user.phone, experienceYears: cleaner.experienceYears, about: cleaner.bio, areaIds });
    }
    await call(adminUser, 'POST', `/admin/applications/${(await pending()).id}/review`, { decision: 'approve' });
  }
  if (await one('select 1 from public.cleaner_schedule where cleaner_id = $1 limit 1', [user.id])) return;
  await call(user, 'PUT', '/cleaner/profile', {
    bio: cleaner.bio, experienceYears: cleaner.experienceYears, isAvailable: true, areaIds,
    serviceIds: cleaner.services.map((slug) => services.get(slug).id), showPublicly: cleaner.showPublicly,
  });
  await call(user, 'PUT', '/cleaner/schedule', { days: cleaner.weekdays.map((weekday) => ({ weekday, startTime: cleaner.from, endTime: cleaner.to })) });
}

const bookingByKey = (customerId, key) =>
  one('select id, status, cleaner_id, scheduled_at, duration_minutes, confirmed_at from public.bookings where customer_id = $1 and idempotency_key = $2', [customerId, key]);

const TARGET = { new: 'pending', offered: 'pending', accepted: 'accepted', ready: 'accepted', in_progress: 'in_progress', completed: 'completed', cancelled: 'cancelled' };

async function ensureOrder(o, index, context) {
  const { now, users, addresses, areas, services, extras, rules } = context;
  const customer = users[o.customer];
  const cleaner = o.cleaner ? users[o.cleaner] : null;
  const adminUser = users.admin;
  const address = ADDRESSES.find((a) => a.customer === o.customer && a.label === o.address);
  const key = stableUuid(`order:${o.key}`);
  const load = () => bookingByKey(customer.id, key);
  let row = await load();
  let advanced = false;

  if (!row) {
    // A temporary slot far ahead, a different one for each order; the real time is set below.
    const date = new Date(now.getTime() + 5 * HOUR + (rules.maxDaysAhead - 1 - (index % 14)) * DAY).toISOString().slice(0, 10);
    const hour = rules.workStartHour + 1 + 2 * Math.floor(index / 14);
    const quote = computeQuote({
      service: services.get(o.service), rooms: o.rooms, bathrooms: o.bathrooms,
      extras: o.extras.map((slug) => extras.get(slug)), areaSurcharge: areas.get(address.area).surcharge,
    });
    await call(customer, 'POST', '/bookings', {
      serviceSlug: o.service, rooms: o.rooms, bathrooms: o.bathrooms, extraSlugs: o.extras, addressId: addresses.get(`${o.customer}/${o.address}`),
      scheduledAt: `${date}T${String(hour).padStart(2, '0')}:00:00+05:00`, paymentMethod: o.payment, note: o.note ?? null,
      expectedTotal: quote.total, idempotencyKey: key,
    });
    row = await load();
    advanced = true;
    created.orders++;
  }

  if (o.paid && row.status !== 'cancelled' && !(await one(`select 1 from public.payments where booking_id = $1 and status in ('paid', 'refunded')`, [row.id]))) {
    const { paymentId } = await call(customer, 'POST', `/payments/checkout/${row.id}`);
    await call(customer, 'POST', `/payments/${paymentId}/simulate`, { outcome: 'paid' });
  }

  const goal = o.state === 'cancelled' ? (o.cancel.afterAccept ? 'accepted' : 'pending') : TARGET[o.state];
  const move = async (actor, route, body) => {
    await call(actor, 'POST', route, body);
    row = await load();
    advanced = true;
  };

  if (row.status === 'pending' && cleaner && !row.cleaner_id) await move(adminUser, `/admin/bookings/${row.id}/assign`, { cleanerId: cleaner.id });
  if (row.status === 'pending' && cleaner && row.cleaner_id === cleaner.id && ['accepted', 'in_progress', 'completed'].includes(goal)) {
    await move(cleaner, `/cleaner/jobs/${row.id}/accept`);
  }

  // Cancelled while the visit is still far away, so it is not recorded as a late cancellation.
  if (o.state === 'cancelled' && ['pending', 'accepted'].includes(row.status)) {
    await move(o.cancel.by === 'admin' ? adminUser : customer, `/bookings/${row.id}/cancel`, { reason: o.cancel.reason });
  }

  // Put the visit where the story needs it: on first creation, or when time has passed an
  // upcoming order by since the last run.
  const t = timeline(o, now, row.duration_minutes);
  const fresh = row.scheduled_at - now > 10 * DAY;
  const stale = ['new', 'offered', 'accepted', 'ready'].includes(o.state) && row.status === TARGET[o.state]
    && now - row.scheduled_at > (o.state === 'ready' ? 12 * HOUR : 0);
  if (fresh || stale) {
    await q('update public.bookings set scheduled_at = $2, ends_at = $3, created_at = least(created_at, $4) where id = $1', [row.id, t.scheduledAt, t.endsAt, t.createdAt]);
    if (fresh) advanced = true;
    row = await load();
  }

  if (o.chat && ['accepted', 'in_progress'].includes(row.status)) {
    for (const [i, [from, body]] of o.chat.entries()) {
      const sender = from === 'customer' ? customer : cleaner;
      const clientMessageId = stableUuid(`message:${o.key}:${i}`);
      if (await one('select 1 from public.messages where sender_id = $1 and client_message_id = $2', [sender.id, clientMessageId])) continue;
      await call(sender, 'POST', `/bookings/${row.id}/messages`, { body, clientMessageId });
      created.messages++;
    }
  }

  if (row.status === 'accepted' && ['in_progress', 'completed'].includes(goal)) {
    await upload(cleaner, `/cleaner/jobs/${row.id}/photos/before`, await roomPhoto(o.key, 'before'));
    await move(cleaner, `/cleaner/jobs/${row.id}/start`);
    const { tasks } = await one('select jsonb_array_length(checklist) as tasks from public.bookings where id = $1', [row.id]);
    for (let task = 0; task < (goal === 'completed' ? tasks : Math.floor(tasks / 2)); task++) {
      await call(cleaner, 'PATCH', `/cleaner/jobs/${row.id}/checklist`, { index: task, done: true });
    }
    if (goal === 'completed') {
      await upload(cleaner, `/cleaner/jobs/${row.id}/photos/after`, await roomPhoto(o.key, 'after'));
      await move(cleaner, `/cleaner/jobs/${row.id}/complete`, { report: 'Barcha vazifalar bajarildi (demo hisobot).' });
    }
  }

  if (row.status === 'completed') {
    if (o.confirmed && !row.confirmed_at) await move(customer, `/bookings/${row.id}/confirm`);
    if (o.review && !(await one('select 1 from public.reviews where booking_id = $1', [row.id]))) {
      await move(customer, `/bookings/${row.id}/review`, { rating: o.review.rating, comment: o.review.comment, publishConsent: o.review.consent });
      if (o.review.featured) {
        const { id } = await one('select id from public.reviews where booking_id = $1', [row.id]);
        await call(adminUser, 'PATCH', `/admin/reviews/${id}`, { isFeatured: true });
      }
    }
    if (o.complaint && !(await one('select 1 from public.complaints where booking_id = $1 and author_id = $2', [row.id, customer.id]))) {
      const { id } = await call(customer, 'POST', `/bookings/${row.id}/complaints`, { subject: o.complaint.subject, body: o.complaint.body });
      if (o.complaint.answer) await call(adminUser, 'POST', `/admin/complaints/${id}/resolve`, o.complaint.answer);
      advanced = true;
    }
  }

  if (advanced) await dateHistory(row.id, t, now);
}

/** The API stamps everything "now". Spread the history over the past so lists and charts have dates. */
async function dateHistory(id, t, now) {
  const reviewed = t.reviewedAt ?? (t.completedAt && new Date(Math.min(t.completedAt.getTime() + HOUR, now.getTime())));
  const times = [id, t.createdAt, t.acceptedAt, t.startedAt, t.completedAt, t.cancelledAt, reviewed];
  const stamp = `$1::uuid as id, $2::timestamptz as created, $3::timestamptz as accepted, $4::timestamptz as started,
    $5::timestamptz as completed, $6::timestamptz as cancelled, $7::timestamptz as reviewed`;
  await q(
    `update public.bookings b set
       created_at = x.created,
       accepted_at = case when b.accepted_at is null then null else coalesce(x.accepted, x.created) end,
       started_at = case when b.started_at is null then null else coalesce(x.started, b.started_at) end,
       completed_at = case when b.completed_at is null then null else coalesce(x.completed, b.completed_at) end,
       cancelled_at = case when b.cancelled_at is null then null else coalesce(x.cancelled, b.cancelled_at) end,
       confirmed_at = case when b.confirmed_at is null then null else coalesce(x.reviewed, b.confirmed_at) end
     from (select ${stamp}) x where b.id = x.id`,
    times,
  );
  // One "when did this happen" rule for the order's events and the notices about them.
  const when = (column) => `case
      when ${column} in ('accepted', 'booking_accepted') then coalesce(x.accepted, x.created)
      when ${column} in ('started', 'booking_started') then coalesce(x.started, x.created)
      when ${column} in ('completed', 'booking_completed', 'complaint_new', 'complaint_updated') then coalesce(x.completed, x.created)
      when ${column} in ('confirmed', 'booking_confirmed', 'review_new') then coalesce(x.reviewed, x.created)
      when ${column} in ('cancelled', 'cancelled_late', 'booking_cancelled') then coalesce(x.cancelled, x.created)
      when ${column} = 'message' then coalesce(x.accepted, x.created) + interval '20 minutes'
      else x.created end`;
  await q(`update public.booking_events e set created_at = ${when('e.type')} from (select ${stamp}) x where e.booking_id = x.id`, times);
  await q(`update public.notifications n set created_at = ${when('n.type')} from (select ${stamp}) x where n.data->>'bookingId' = x.id::text`, times);
  await q(`update public.payments p set created_at = case when p.provider = 'cash' then coalesce(x.completed, x.created) else x.created end
           from (select ${stamp}) x where p.booking_id = x.id`, times);
  await q(`update public.reviews r set created_at = coalesce(x.reviewed, r.created_at) from (select ${stamp}) x where r.booking_id = x.id`, times);
  await q(`update public.complaints c set created_at = coalesce(x.completed, c.created_at) from (select ${stamp}) x where c.booking_id = x.id`, times);
  await q(
    `update public.messages m set created_at = least($2::timestamptz + y.n * interval '5 minutes', now())
     from (select id, row_number() over (order by id) as n from public.messages where booking_id = $1) y where m.id = y.id and $2::timestamptz is not null`,
    [id, t.acceptedAt],
  );
}

async function seed() {
  // Fails here, with a clear reason, if Supabase is stopped or the migrations are not applied.
  await q('select 1 from public.cleaner_documents limit 1').catch((error) => {
    throw new Error(`The local database is not ready (${error.message}). Run: npm run db:start, then npx supabase migration up`);
  });

  const now = new Date();
  const areas = new Map((await q('select slug, id, surcharge::int as surcharge from public.areas where is_active')).map((a) => [a.slug, a]));
  const services = new Map(
    (await q(`select slug, id, base_price::int as "basePrice", price_per_room::int as "pricePerRoom", price_per_bathroom::int as "pricePerBathroom",
       base_minutes as "baseMinutes", minutes_per_room as "minutesPerRoom", minutes_per_bathroom as "minutesPerBathroom"
       from public.services where is_active`)).map((s) => [s.slug, s]),
  );
  const extras = new Map((await q('select slug, price::int as price, minutes from public.service_extras where is_active')).map((e) => [e.slug, e]));
  const rules = (await one(`select value from public.system_settings where key = 'booking'`)).value;
  const missing = [
    ...ORDERS.map((o) => o.service).filter((s) => !services.has(s)),
    ...ORDERS.flatMap((o) => o.extras).filter((e) => !extras.has(e)),
    ...[...ADDRESSES.map((a) => a.area), ...CLEANERS.flatMap((c) => c.areas)].filter((a) => !areas.has(a)),
  ];
  if (missing.length) throw new Error(`The demo data needs these catalog entries to be active: ${[...new Set(missing)].join(', ')}`);

  api = await startApi();

  const users = {};
  for (const account of ACCOUNTS) users[account.key] = await ensureAccount(account);
  console.log('Accounts ready.');

  for (const cleaner of CLEANERS) await ensureCleaner(cleaner, users[cleaner.key], users.admin, areas, services);
  for (const a of APPLICATIONS) {
    const user = users[a.key];
    const find = () => one('select id from public.cleaner_applications where user_id = $1', [user.id]);
    if (await find()) continue;
    await call(user, 'POST', '/cleaner-application', {
      fullName: user.name, phone: user.phone, experienceYears: a.experienceYears, about: a.about, areaIds: a.areas.map((s) => areas.get(s).id),
    });
    if (a.reject) await call(users.admin, 'POST', `/admin/applications/${(await find()).id}/review`, { decision: 'reject', reason: a.reject });
  }
  for (const d of DOCUMENTS) {
    const owner = users[d.owner];
    const find = () => one('select id from public.cleaner_documents where user_id = $1 and kind = $2', [owner.id, d.kind]);
    if (await find()) continue;
    await upload(owner, `/documents/${d.kind}`, await documentImage(owner.name, d.title));
    if (d.approve) await call(users.admin, 'POST', `/admin/documents/${(await find()).id}/review`, { decision: 'approve' });
  }
  console.log('Cleaners, applications and documents ready.');

  const addresses = new Map();
  for (const a of ADDRESSES) {
    const user = users[a.customer];
    const found = await one('select id from public.addresses where user_id = $1 and label = $2 and deleted_at is null', [user.id, a.label]);
    const { id } = found ?? (await call(user, 'POST', '/addresses', { label: a.label, areaId: areas.get(a.area).id, street: a.street, apartment: a.apartment, notes: a.notes }));
    addresses.set(`${a.customer}/${a.label}`, id);
  }
  for (const [key, slugs] of Object.entries(FAVORITES)) for (const slug of slugs) await call(users[key], 'PUT', `/favorites/${slug}`);

  const context = { now, users, addresses, areas, services, extras, rules };
  for (const [index, o] of ORDERS.entries()) {
    await ensureOrder(o, index, context).catch((error) => {
      throw new Error(`Order ${o.key}: ${error.message}`);
    });
  }
  console.log('Orders, reviews, complaints and chats ready.');

  if (!(await one(`select 1 from public.notifications where type = 'announcement' and data->>'title' = $1 and user_id = $2`, [ANNOUNCEMENT.title, users.mijoz.id]))) {
    await call(users.admin, 'POST', '/admin/announcements', ANNOUNCEMENT);
  }
  for (const m of CONTACT_MESSAGES) {
    const find = () => one('select id from public.contact_messages where contact = $1 and message = $2', [m.contact, m.message]);
    if (await find()) continue;
    await call(null, 'POST', '/contact', { name: m.name, contact: m.contact, message: m.message });
    if (m.handled) await call(users.admin, 'POST', `/admin/contact-messages/${(await find()).id}/handled`);
  }
  // Old notices count as read, so the badges show only recent ones.
  if (created.orders) {
    await q(`update public.notifications set read_at = created_at + interval '1 hour'
             where user_id = any($1::uuid[]) and read_at is null and created_at < now() - interval '2 days'`, [Object.values(users).map((u) => u.id)]);
  }

  if (!HOSTED) writeWebEnv(
    withSettings(webEnv, {
      NEXT_PUBLIC_PAYMENTS_TEST_MODE: 'true',
      NEXT_PUBLIC_DEMO_LOGIN: 'true',
      NEXT_PUBLIC_DEMO_ADMIN_PASSWORD: PASSWORDS.admin,
      NEXT_PUBLIC_DEMO_CUSTOMER_PASSWORD: PASSWORDS.customer,
      NEXT_PUBLIC_DEMO_CLEANER_PASSWORD: PASSWORDS.cleaner,
    }),
  );

  const ids = Object.values(users).map((u) => u.id);
  const totals = await one(
    `select (select count(*)::int from public.bookings where customer_id = any($1::uuid[])) as orders,
       (select count(*)::int from public.reviews where customer_id = any($1::uuid[])) as reviews,
       (select count(*)::int from public.notifications where user_id = any($1::uuid[])) as notifications,
       (select count(*)::int from public.messages where sender_id = any($1::uuid[])) as messages,
       (select count(*)::int from public.complaints where author_id = any($1::uuid[])) as complaints`,
    [ids],
  );
  console.log(`Demo data: ${ids.length} accounts, ${totals.orders} orders, ${totals.reviews} reviews, ${totals.messages} messages, ${totals.complaints} complaints, ${totals.notifications} notifications.`);
  console.log(`New this run: ${created.accounts} accounts, ${created.orders} orders, ${created.messages} messages.`);
  console.log(HOSTED ? 'Hosted demo ready. Sign in on the website with the passwords you chose (docs/DEMO_HOSTED.md).' : 'Sign-in details: docs/DEMO_ACCOUNTS.md. Restart the website to show the demo sign-in buttons.');
}

try {
  await seed();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  api?.stop();
  await db.end();
}
