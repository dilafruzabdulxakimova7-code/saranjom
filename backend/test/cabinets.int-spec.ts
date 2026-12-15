import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addAddress, createUser, db, http, JPEG, order, PRICE, privateArea, slot, startApp, type TestUser } from './helpers.js';

/** The customer, cleaner and admin cabinets: what each sees, and what each is refused. */
let app: NestExpressApplication;
let customer: TestUser;
let stranger: TestUser;
let cleaner: TestUser;
let backup: TestUser;
let admin: TestUser;
let area: string;
let addressId: string;

beforeAll(async () => {
  app = await startApp();
  area = await privateArea();
  [customer, stranger, admin] = await Promise.all([createUser(), createUser(), createUser('admin')]);
  [cleaner, backup] = await Promise.all([createUser('cleaner', area), createUser('cleaner', area)]);
  addressId = await addAddress(app, customer, area);
});
afterAll(async () => {
  await app.close();
  await db.end();
});

const place = async (days: number, hour = 10) =>
  (await http(app, customer).post('/bookings', order(addressId, { scheduledAt: slot(days, hour) })).expect(201)).body;

/** Accepts the job, takes the "before" picture and starts it, as if the day has come. */
async function startJob(id: string, worker: TestUser) {
  const jobs = http(app, worker);
  await jobs.post(`/cleaner/jobs/${id}/accept`).expect(200);
  await db.query(`update public.bookings set scheduled_at = now(), ends_at = now() + interval '2 hours' where id = $1`, [id]);
  await jobs.upload(`/cleaner/jobs/${id}/photos/before`, JPEG(`before ${id}`)).expect(201);
  await jobs.post(`/cleaner/jobs/${id}/start`).expect(200);
}

describe('the job from order to sign-off', () => {
  it('copies the task list, records progress and a report, and lets only the customer close it', async () => {
    const booking = await place(3);
    expect(booking.checklist.length).toBeGreaterThan(0);
    expect(booking.checklist.every((t: { done: boolean }) => !t.done)).toBe(true);
    const url = `/cleaner/jobs/${booking.id}`;

    await http(app, cleaner).patch(`${url}/checklist`, { index: 0, done: true }).expect(409);
    await startJob(booking.id, cleaner);
    await http(app, backup).patch(`${url}/checklist`, { index: 0, done: true }).expect(409);
    await http(app, cleaner).patch(`${url}/checklist`, { index: 99, done: true }).expect(409);
    const ticked = (await http(app, cleaner).patch(`${url}/checklist`, { index: 0, done: true }).expect(200)).body;
    expect(ticked.checklist[0].done).toBe(true);
    expect((await http(app, customer).get(`/bookings/${booking.id}`).expect(200)).body.checklist[0].done).toBe(true);

    await http(app, customer).post(`/bookings/${booking.id}/confirm`).expect(409);
    await http(app, cleaner).upload(`${url}/photos/after`, JPEG(`after ${booking.id}`)).expect(201);
    const done = (await http(app, cleaner).post(`${url}/complete`, { report: 'Hammasi tozalandi' }).expect(200)).body;
    expect(done).toMatchObject({ status: 'completed', completionReport: 'Hammasi tozalandi', confirmedAt: null });

    const waiting = (await http(app, customer).get('/dashboard/customer').expect(200)).body;
    expect(waiting.counts).toMatchObject({ toConfirm: 1, completed: 1 });
    expect(waiting.spent).toBe(PRICE);

    await http(app, stranger).post(`/bookings/${booking.id}/confirm`).expect(404);
    await http(app, cleaner).post(`/bookings/${booking.id}/confirm`).expect(404);
    const closed = (await http(app, customer).post(`/bookings/${booking.id}/confirm`).expect(200)).body;
    expect(closed.confirmedAt).not.toBeNull();
    expect(closed.events.map((e: { type: string }) => e.type)).toContain('confirmed');
    expect((await http(app, customer).post(`/bookings/${booking.id}/confirm`).expect(409)).body.code).toBe('already_confirmed');

    const earned = (await http(app, cleaner).get('/dashboard/cleaner').expect(200)).body;
    expect(earned.earnings.total).toBe(PRICE * 0.8);
    expect(earned.counts.completed).toBe(1);

    // Publishing needs the author's consent and then an admin's choice.
    await http(app, customer).post(`/bookings/${booking.id}/review`, { rating: 5, comment: 'Juda toza' }).expect(201);
    const reviews = (await http(app, admin).get('/admin/reviews').expect(200)).body;
    const review = reviews.find((r: { bookingId: string }) => r.bookingId === booking.id);
    expect(review).toMatchObject({ publishConsent: false, isFeatured: false });
    expect((await http(app, admin).patch(`/admin/reviews/${review.id}`, { isFeatured: true }).expect(409)).body.code).toBe('consent_required');
    await db.query('update public.reviews set publish_consent = true where id = $1', [review.id]);
    await http(app, admin).patch(`/admin/reviews/${review.id}`, { isFeatured: true }).expect(200);
    expect((await http(app).get('/public/testimonials').expect(200)).body).toContainEqual({ name: 'Test C.', rating: 5, comment: 'Juda toza' });
    await http(app, admin).patch(`/admin/reviews/${review.id}`, { isHidden: true }).expect(200);
    const hidden = (await db.query('select is_featured from public.reviews where id = $1', [review.id])).rows[0];
    expect(hidden.is_featured).toBe(false);
    expect((await http(app, customer).get('/reviews/mine').expect(200)).body).toHaveLength(1);
  });

  it('lets an admin move work in progress to another cleaner', async () => {
    const booking = await place(5);
    await startJob(booking.id, cleaner);
    await http(app, admin).patch(`/admin/users/${cleaner.id}`, { isBlocked: true }).expect(200);
    expect((await http(app, admin).post(`/admin/bookings/${booking.id}/assign`, { cleanerId: cleaner.id }).expect(409)).body.code).toBe('already_assigned');
    const moved = (await http(app, admin).post(`/admin/bookings/${booking.id}/assign`, { cleanerId: backup.id }).expect(200)).body;
    expect(moved).toMatchObject({ status: 'in_progress', cleaner: { id: backup.id } });
    await http(app, admin).patch(`/admin/users/${cleaner.id}`, { isBlocked: false }).expect(200);
    await http(app, backup).upload(`/cleaner/jobs/${booking.id}/photos/after`, JPEG(`after ${booking.id}`)).expect(201);
    await http(app, backup).post(`/cleaner/jobs/${booking.id}/complete`).expect(200);
  });
});

describe('cleaner settings', () => {
  it('hides jobs of services the cleaner did not choose', async () => {
    const booking = await place(7);
    const office = (await db.query(`select id from public.services where slug = 'office'`)).rows[0].id as string;
    const settings = { bio: '', experienceYears: 1, isAvailable: true, areaIds: [area] };
    const saved = (await http(app, cleaner).put('/cleaner/profile', { ...settings, serviceIds: [office] }).expect(200)).body;
    expect(saved.serviceIds).toEqual([office]);
    const offers = (await http(app, cleaner).get('/cleaner/jobs?scope=available').expect(200)).body;
    expect(offers.map((j: { id: string }) => j.id)).not.toContain(booking.id);
    await http(app, cleaner).post(`/cleaner/jobs/${booking.id}/accept`).expect(409);
    const candidates = (await http(app, admin).get(`/admin/bookings/${booking.id}/candidates`).expect(200)).body;
    expect(candidates.find((c: { id: string }) => c.id === cleaner.id).doesService).toBe(false);
    await http(app, cleaner).put('/cleaner/profile', { ...settings, serviceIds: [] }).expect(200);
    await http(app, cleaner).post(`/cleaner/jobs/${booking.id}/accept`).expect(200);
  });

  it('flags an offer that clashes with an accepted job', async () => {
    const first = await place(9, 10);
    const second = await place(9, 11);
    await http(app, cleaner).post(`/cleaner/jobs/${first.id}/accept`).expect(200);
    const offers = (await http(app, cleaner).get('/cleaner/jobs?scope=available').expect(200)).body;
    expect(offers.find((j: { id: string }) => j.id === second.id).hasConflict).toBe(true);
  });

  it('shows a cleaner on the public site only after they agree', async () => {
    const name = `Publik ${randomUUID().slice(0, 6)}`;
    await db.query('update public.profiles set full_name = $2 where id = $1', [backup.id, name]);
    await db.query('update public.cleaner_profiles set rating_avg = 5, rating_count = 100000 where user_id = $1', [backup.id]);
    const names = async () => (await http(app).get('/public/cleaners').expect(200)).body.map((c: { name: string }) => c.name);
    const shown = `Publik ${name.slice(7, 8).toUpperCase()}.`;
    expect(await names()).not.toContain(shown);
    const settings = { bio: '', experienceYears: 2, isAvailable: true, areaIds: [area] };
    await http(app, backup).put('/cleaner/profile', { ...settings, showPublicly: true }).expect(200);
    expect(await names()).toContain(shown);
    await http(app, backup).put('/cleaner/profile', { ...settings, showPublicly: false }).expect(200);
    await db.query('update public.cleaner_profiles set rating_avg = 0, rating_count = 0 where user_id = $1', [backup.id]);
  });
});

describe('private documents', () => {
  it('accepts papers from applicants and cleaners only, and shows them to their owner and admins', async () => {
    const applicant = await createUser();
    await http(app, applicant).upload('/documents/identity', JPEG('id')).expect(403);
    await http(app, applicant)
      .post('/cleaner-application', { fullName: 'Test Arizachi', phone: '+998901234567', experienceYears: 2, about: 'Tajribam bor, ishlamoqchiman', areaIds: [area] })
      .expect(201);
    await http(app, applicant).upload('/documents/passport', JPEG('id')).expect(400);
    await http(app, applicant).upload('/documents/identity', Buffer.from('<html></html>'), 'x.jpg').expect(400);
    const first = (await http(app, applicant).upload('/documents/identity', JPEG('id')).expect(201)).body;
    expect((await http(app, applicant).upload('/documents/identity', JPEG('id')).expect(201)).body).toEqual({ id: first.id, duplicate: true });

    const [mine] = (await http(app, applicant).get('/documents').expect(200)).body;
    expect(mine).toMatchObject({ kind: 'identity', status: 'pending' });
    expect((await fetch(mine.url)).status).toBe(200);
    expect((await fetch(mine.url.split('?')[0].replace('/object/sign/', '/object/public/'))).status).toBeGreaterThanOrEqual(400);
    expect((await http(app, stranger).get('/documents').expect(200)).body).toEqual([]);
    await http(app, stranger).delete(`/documents/${first.id}`).expect(404);
    await http(app, stranger).get('/admin/documents').expect(403);
    expect((await applicant.client.storage.from('cleaner-documents').list(applicant.id)).data ?? []).toEqual([]);

    await http(app, admin).post(`/admin/documents/${first.id}/review`, { decision: 'approve' }).expect(200);
    const listed = (await http(app, admin).get(`/admin/documents?userId=${applicant.id}`).expect(200)).body;
    expect(listed[0].status).toBe('approved');
    // A judged document stays on record.
    await http(app, applicant).delete(`/documents/${first.id}`).expect(404);
  });
});

describe('favourites, chat, payments and admin records', () => {
  it('keeps favourites per user', async () => {
    await http(app, customer).put('/favorites/deep').expect(204);
    await http(app, customer).put('/favorites/deep').expect(204);
    await http(app, customer).put('/favorites/nothing').expect(404);
    expect((await http(app, customer).get('/favorites').expect(200)).body).toEqual(['deep']);
    expect((await http(app, stranger).get('/favorites').expect(200)).body).toEqual([]);
    await http(app, customer).delete('/favorites/deep').expect(204);
    expect((await http(app, customer).get('/favorites').expect(200)).body).toEqual([]);
  });

  it('counts unread messages and records when an admin reads a private chat', async () => {
    const booking = await place(11);
    await http(app, cleaner).post(`/cleaner/jobs/${booking.id}/accept`).expect(200);
    const sent = (await http(app, cleaner).post(`/bookings/${booking.id}/messages`, { body: 'Yo‘ldaman', clientMessageId: randomUUID() }).expect(201)).body;
    const inbox = async (user: TestUser) =>
      (await http(app, user).get('/conversations').expect(200)).body.find((c: { bookingId: string }) => c.bookingId === booking.id);
    expect(await inbox(customer)).toMatchObject({ unread: 1, lastBody: 'Yo‘ldaman' });
    expect(await inbox(cleaner)).toMatchObject({ unread: 0 });
    expect(await inbox(stranger)).toBeUndefined();
    await http(app, stranger).post(`/bookings/${booking.id}/messages/read`, { lastId: sent.id }).expect(404);
    await http(app, customer).post(`/bookings/${booking.id}/messages/read`, { lastId: sent.id }).expect(204);
    expect(await inbox(customer)).toMatchObject({ unread: 0 });
    const notices = (await http(app, customer).get('/notifications').expect(200)).body.items;
    expect(notices.filter((n: { type: string; data: { bookingId: string }; readAt: string | null }) => n.type === 'message' && n.data.bookingId === booking.id && !n.readAt)).toEqual([]);

    expect(await inbox(admin)).toMatchObject({ peer: 'Test customer ↔ Test cleaner' });
    await http(app, admin).get(`/bookings/${booking.id}/messages`).expect(200);
    const log = await db.query(`select 1 from public.audit_logs where action = 'chat.view' and entity_id = $1 and actor_id = $2`, [booking.id, admin.id]);
    expect(log.rowCount).toBe(1);
  });

  it('shows each customer their own payments and admins all of them', async () => {
    const mine = (await http(app, customer).get('/payments').expect(200)).body;
    expect(mine.length).toBeGreaterThan(0);
    expect((await http(app, stranger).get('/payments').expect(200)).body).toEqual([]);
    const all = (await http(app, admin).get('/payments').expect(200)).body;
    expect(all[0].totalCount).toBeGreaterThanOrEqual(mine.length);
  });

  it('gives admins figures, a cleaner list and filtered orders', async () => {
    const figures = (await http(app, admin).get('/admin/analytics').expect(200)).body;
    expect(figures.daily).toHaveLength(14);
    expect(figures.weekly).toHaveLength(12);
    expect(figures.monthly).toHaveLength(12);
    expect(figures.totals.completed).toBeGreaterThan(0);
    expect(figures.byService.length).toBeGreaterThan(0);

    const cleaners = (await http(app, admin).get(`/admin/cleaners?q=${encodeURIComponent(backup.email)}`).expect(200)).body;
    expect(cleaners).toHaveLength(1);
    expect(cleaners[0]).toMatchObject({ completedJobs: 1, totalCount: 1 });
    expect(cleaners[0].areas).toHaveLength(1);

    const orders = (await http(app, admin).get(`/admin/bookings?areaId=${area}&userId=${customer.id}&status=completed`).expect(200)).body;
    expect(orders).toHaveLength(2);
    expect(orders[0]).toMatchObject({ totalCount: 2, customerName: 'Test customer' });
    await http(app, admin).get('/admin/bookings?areaId=nope').expect(400);
  });

  it('records who handled a contact message', async () => {
    const name = `Guest ${randomUUID().slice(0, 6)}`;
    await http(app).post('/contact', { name, contact: '+998900000000', message: 'Narx haqida savolim bor' }).expect(204);
    const list = (await http(app, admin).get('/admin/contact-messages').expect(200)).body;
    const message = list.find((m: { name: string }) => m.name === name);
    await http(app, admin).post(`/admin/contact-messages/${message.id}/handled`).expect(204);
    await http(app, admin).post(`/admin/contact-messages/${message.id}/handled`).expect(204);
    const log = await db.query(`select 1 from public.audit_logs where action = 'contact.handled' and entity_id = $1`, [message.id]);
    expect(log.rowCount).toBe(1);
  });
});
