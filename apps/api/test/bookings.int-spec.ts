import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sign } from '../src/modules/payments/payment.provider.js';
import { addAddress, createUser, db, env, http, JPEG, order, PRICE, privateArea, slot, startApp, type TestUser } from './helpers.js';

let app: NestExpressApplication;
let customer: TestUser;
let other: TestUser;
let cleanerA: TestUser;
let cleanerB: TestUser;
let admin: TestUser;
let addressId: string;

beforeAll(async () => {
  app = await startApp();
  const area = await privateArea();
  [customer, other, admin] = await Promise.all([createUser(), createUser(), createUser('admin')]);
  [cleanerA, cleanerB] = await Promise.all([createUser('cleaner', area), createUser('cleaner', area)]);
  addressId = await addAddress(app, customer, area);
});
afterAll(async () => {
  await app.close();
  await db.end();
});

const place = async (extra: object = {}) => (await http(app, customer).post('/bookings', order(addressId, extra)).expect(201)).body;

describe('creating a booking', () => {
  it('computes the price on the server and refuses a stale or forged total', async () => {
    const forged = await http(app, customer).post('/bookings', order(addressId, { expectedTotal: 1 })).expect(409);
    expect(forged.body).toMatchObject({ code: 'price_changed', total: PRICE });
    const booking = await place();
    expect(booking).toMatchObject({ status: 'pending', priceTotal: PRICE, paymentMethod: 'cash' });
    expect(booking.address.street).toBe('Amir Temur 1');
  });

  it('creates exactly one order when the same request is sent many times at once', async () => {
    const body = order(addressId, { scheduledAt: slot(5) });
    const responses = await Promise.all(Array.from({ length: 6 }, () => http(app, customer).post('/bookings', body)));
    expect(responses.map((r) => r.status)).toEqual(Array(6).fill(201));
    expect(new Set(responses.map((r) => r.body.id)).size).toBe(1);
    const rows = await db.query('select count(*)::int as n from public.bookings where customer_id = $1 and idempotency_key = $2', [customer.id, body.idempotencyKey]);
    expect(rows.rows[0].n).toBe(1);
  });

  it.each([
    [{ scheduledAt: slot(0, 8) }, 'too_soon'],
    [{ scheduledAt: slot(120) }, 'too_far'],
    [{ scheduledAt: slot(3, 23) }, 'outside_hours'],
    [{ serviceSlug: 'nope' }, 'service_unavailable'],
    [{ extraSlugs: ['nope'] }, 'extra_unavailable'],
    [{ rooms: 99 }, 'validation'],
  ])('rejects %o as %s', async (extra, code) => {
    const res = await http(app, customer).post('/bookings', order(addressId, extra)).expect(400);
    expect(res.body.code).toBe(code);
  });

  it('stops one customer from holding more than 10 open orders', async () => {
    const spammer = await createUser();
    const address = await addAddress(app, spammer, await privateArea());
    const send = () => http(app, spammer).post('/bookings', order(address));
    for (let i = 0; i < 10; i++) await send().expect(201);
    expect((await send().expect(409)).body.code).toBe('too_many_open');
  });

  it("cannot use another customer's address or read their order", async () => {
    await http(app, other).post('/bookings', order(addressId)).expect(400);
    const booking = await place();
    await http(app, other).get(`/bookings/${booking.id}`).expect(404);
    await http(app, other).post(`/bookings/${booking.id}/cancel`, {}).expect(404);
    await http(app, other).get(`/bookings/${booking.id}/messages`).expect(404);
  });
});

describe('cleaner competition and job lifecycle', () => {
  it('hides street, note and customer until the job is accepted', async () => {
    const booking = await place({ scheduledAt: slot(7) });
    const jobs = (await http(app, cleanerA).get('/cleaner/jobs?scope=available').expect(200)).body;
    const job = jobs.find((j: { id: string }) => j.id === booking.id);
    expect(job).toMatchObject({ address: null, note: null, customerId: '', cleanerEarning: PRICE * 0.8 });
    await http(app, cleanerA).get(`/bookings/${booking.id}`).expect(404);
  });

  it('gives a job to exactly one of two cleaners accepting at the same moment', async () => {
    const booking = await place({ scheduledAt: slot(9) });
    const [a, b] = await Promise.all([cleanerA, cleanerB].map((c) => http(app, c).post(`/cleaner/jobs/${booking.id}/accept`)));
    expect([a!.status, b!.status].sort()).toEqual([200, 409]);
    expect((a!.status === 409 ? a! : b!).body.code).toBe('not_available');
  });

  it('refuses two overlapping jobs for one cleaner, even when accepted concurrently', async () => {
    const area = await privateArea();
    const [client, cleaner] = [await createUser(), await createUser('cleaner', area)];
    const address = await addAddress(app, client, area);
    const book = async (hour: number) =>
      (await http(app, client).post('/bookings', order(address, { scheduledAt: slot(11, hour) })).expect(201)).body;
    // Repeated because the race only shows when both updates are in flight together.
    for (let round = 0; round < 12; round++) {
      const pair = [await book(10), await book(11)];
      const results = await Promise.all(pair.map((b) => http(app, cleaner).post(`/cleaner/jobs/${b.id}/accept`)));
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(results.find((r) => r.status === 409)!.body.code).toBe('schedule_conflict');
      for (const b of pair) await http(app, client).post(`/bookings/${b.id}/cancel`, {}).expect(200);
    }
  });

  it('runs accept, photos, start, complete, pay and review', async () => {
    const booking = await place({ scheduledAt: slot(13) });
    const jobs = http(app, cleanerA);
    const url = `/cleaner/jobs/${booking.id}`;
    const accepted = (await jobs.post(`${url}/accept`).expect(200)).body;
    expect(accepted.address.street).toBe('Amir Temur 1');
    expect(accepted.customer.fullName).toContain('customer');

    expect((await jobs.post(`${url}/start`).expect(409)).body.code).toBe('too_early');
    // Move the appointment to now, as if the day has come.
    await db.query(`update public.bookings set scheduled_at = now(), ends_at = now() + interval '3 hours' where id = $1`, [booking.id]);
    expect((await jobs.post(`${url}/start`).expect(409)).body.code).toBe('before_photo_required');

    await jobs.upload(`${url}/photos/before`, Buffer.from('<svg onload=alert(1)>'), 'x.jpg').expect(400);
    await jobs.upload(`${url}/photos/before`, Buffer.concat([JPEG('big'), Buffer.alloc(6 * 1024 * 1024)])).expect(413);
    await jobs.upload(`${url}/photos/after`, JPEG('early')).expect(409);
    const first = (await jobs.upload(`${url}/photos/before`, JPEG('before')).expect(201)).body;
    const retry = (await jobs.upload(`${url}/photos/before`, JPEG('before')).expect(201)).body;
    expect(retry).toEqual({ id: first.id, duplicate: true });
    await http(app, cleanerB).upload(`${url}/photos/before`, JPEG('intruder')).expect(404);

    await jobs.post(`${url}/start`).expect(200);
    expect((await jobs.post(`${url}/complete`).expect(409)).body.code).toBe('after_photo_required');
    await jobs.upload(`${url}/photos/after`, JPEG('after')).expect(201);
    const done = (await jobs.post(`${url}/complete`).expect(200)).body;
    expect(done).toMatchObject({ status: 'completed', paymentStatus: 'paid' });

    const seen = (await http(app, customer).get(`/bookings/${booking.id}`).expect(200)).body;
    expect(seen.cleanerEarning).toBeNull();
    expect(seen.photos).toHaveLength(2);
    expect((await fetch(seen.photos[0].url)).status).toBe(200);
    // The bucket is private: without the signature the same file is refused.
    const unsigned = seen.photos[0].url.split('?')[0].replace('/object/sign/', '/object/public/');
    expect((await fetch(unsigned)).status).toBeGreaterThanOrEqual(400);

    await http(app, customer).post(`/bookings/${booking.id}/cancel`, {}).expect(409);
    await http(app, cleanerA).post(`/bookings/${booking.id}/review`, { rating: 5 }).expect(404);
    await http(app, customer).post(`/bookings/${booking.id}/review`, { rating: 4, comment: 'Yaxshi' }).expect(201);
    await http(app, customer).post(`/bookings/${booking.id}/review`, { rating: 1 }).expect(409);
    expect((await jobs.get('/cleaner/profile').expect(200)).body).toMatchObject({ ratingAvg: 4, ratingCount: 1 });
    const earnings = (await jobs.get('/cleaner/earnings').expect(200)).body;
    expect(earnings).toMatchObject({ completedJobs: 1, total: PRICE * 0.8, thisMonth: PRICE * 0.8 });
  });

  it('returns a released job to the pool and tells the customer', async () => {
    const booking = await place({ scheduledAt: slot(15) });
    await http(app, cleanerA).post(`/cleaner/jobs/${booking.id}/accept`).expect(200);
    await http(app, cleanerA).post(`/cleaner/jobs/${booking.id}/release`).expect(200);
    await http(app, cleanerB).post(`/cleaner/jobs/${booking.id}/accept`).expect(200);
    const inbox = (await http(app, customer).get('/notifications').expect(200)).body;
    expect(inbox.items.map((n: { type: string }) => n.type)).toContain('booking_released');
  });
});

describe('chat, complaints and cancellation', () => {
  it('stores a resent message once and closes after cancellation', async () => {
    const booking = await place({ scheduledAt: slot(17) });
    const chat = `/bookings/${booking.id}/messages`;
    expect((await http(app, customer).post(chat, { body: 'Salom', clientMessageId: randomUUID() }).expect(409)).body.code).toBe('chat_closed');
    await http(app, cleanerA).post(`/cleaner/jobs/${booking.id}/accept`).expect(200);

    const message = { body: 'Salom', clientMessageId: randomUUID() };
    const [one, two] = await Promise.all([http(app, customer).post(chat, message), http(app, customer).post(chat, message)]);
    expect([one.status, two.status]).toEqual([201, 201]);
    expect(one.body.id).toBe(two.body.id);
    expect((await http(app, cleanerA).get(chat).expect(200)).body.items).toHaveLength(1);
    await http(app, cleanerB).get(chat).expect(404);

    await http(app, customer).post(`/bookings/${booking.id}/cancel`, { reason: 'Reja o‘zgardi' }).expect(200);
    expect((await http(app, cleanerA).post(chat, { body: 'Hm', clientMessageId: randomUUID() }).expect(409)).body.code).toBe('chat_closed');

    await http(app, customer).post(`/bookings/${booking.id}/complaints`, { subject: 'Muammo', body: 'Tozalovchi javob bermadi' }).expect(201);
    await http(app, customer).post(`/bookings/${booking.id}/complaints`, { subject: 'Yana', body: 'Ikkinchi marta yuboraman' }).expect(409);
    const list = (await http(app, admin).get('/admin/complaints?status=open').expect(200)).body;
    const mine = list.find((c: { bookingId: string }) => c.bookingId === booking.id);
    await http(app, admin).post(`/admin/complaints/${mine.id}/resolve`, { status: 'resolved', response: 'Tekshirildi' }).expect(200);
    expect((await http(app, customer).get('/complaints').expect(200)).body[0]).toMatchObject({ status: 'resolved', adminResponse: 'Tekshirildi' });
  });

  it('lets an admin assign a cleaner and refuses a clash', async () => {
    const booking = await place({ scheduledAt: slot(19) });
    const candidates = (await http(app, admin).get(`/admin/bookings/${booking.id}/candidates`).expect(200)).body;
    expect(candidates.map((c: { id: string }) => c.id).sort()).toEqual([cleanerA.id, cleanerB.id].sort());
    const assigned = (await http(app, admin).post(`/admin/bookings/${booking.id}/assign`, { cleanerId: cleanerB.id }).expect(200)).body;
    expect(assigned).toMatchObject({ status: 'pending', cleaner: { id: cleanerB.id } });
    await http(app, cleanerA).post(`/cleaner/jobs/${booking.id}/accept`).expect(409);
    await http(app, cleanerB).post(`/cleaner/jobs/${booking.id}/accept`).expect(200);
    const clash = await place({ scheduledAt: slot(19) });
    const res = await http(app, admin).post(`/admin/bookings/${clash.id}/assign`, { cleanerId: cleanerB.id }).expect(409);
    expect(res.body.code).toBe('schedule_conflict');
  });
});

describe('test-mode payments and webhooks', () => {
  it('handles failure, retry, duplicate delivery, wrong amount and refund', async () => {
    const customer = await createUser();
    const address = await addAddress(app, customer, await privateArea());
    const booking = (await http(app, customer).post('/bookings', order(address, { scheduledAt: slot(21), paymentMethod: 'test_card' })).expect(201)).body;
    const pay = async () => (await http(app, customer).post(`/payments/checkout/${booking.id}`).expect(201)).body.paymentId as string;
    const first = await pay();
    expect(await pay()).toBe(first);
    expect((await http(app, customer).post(`/payments/${first}/simulate`, { outcome: 'failed' }).expect(201)).body.status).toBe('failed');
    await http(app, other).post(`/payments/${first}/simulate`, { outcome: 'paid' }).expect(404);

    const second = await pay();
    expect(second).not.toBe(first);
    const send = (event: object, signature?: string) => {
      const body = JSON.stringify(event);
      return http(app).post('/payments/webhooks/test_card').set('content-type', 'application/json')
        .set('x-signature', signature ?? sign(body, env.PAYMENTS_WEBHOOK_SECRET)).send(body);
    };
    const event = { eventId: `evt_${randomUUID()}`, paymentId: second, status: 'paid', amount: PRICE };
    await send(event, 'deadbeef').expect(401);
    expect((await send({ ...event, amount: 1 }).expect(400)).body.code).toBe('amount_mismatch');
    expect((await send(event).expect(200)).body).toEqual({ status: 'paid', duplicate: false });
    expect((await send(event).expect(200)).body).toEqual({ status: 'paid', duplicate: true });
    expect((await http(app, customer).post(`/payments/checkout/${booking.id}`).expect(409)).body.code).toBe('already_paid');

    const cancelled = (await http(app, customer).post(`/bookings/${booking.id}/cancel`, {}).expect(200)).body;
    expect(cancelled.paymentStatus).toBe('refunded');
  });
});

describe('an offer is not an accepted job', () => {
  /** Its own customer and district: the shared customer is close to the open-order limit. */
  const setup = async () => {
    const area = await privateArea();
    const [client, first, second] = [await createUser(), await createUser('cleaner', area), await createUser('cleaner', area)];
    const booking = (await http(app, client).post('/bookings', order(await addAddress(app, client, area))).expect(201)).body;
    return { client, first, second, booking };
  };

  it('opens nothing about the customer to the offered cleaner, even after a cancellation', async () => {
    const { client, first, booking } = await setup();
    await http(app, admin).post(`/admin/bookings/${booking.id}/assign`, { cleanerId: first.id }).expect(200);
    await http(app, client).post(`/bookings/${booking.id}/cancel`, {}).expect(200);
    const seen = (await http(app, first).get(`/bookings/${booking.id}`).expect(200)).body;
    expect(seen).toMatchObject({ address: null, note: null, customerId: '', customer: null, photos: [] });
    await http(app, first).get(`/bookings/${booking.id}/messages`).expect(404);
    await http(app, first).post(`/bookings/${booking.id}/complaints`, { subject: 'Muammo', body: 'Manzilni ko‘rsating' }).expect(404);
  });

  it('does not hand the earlier conversation to the next cleaner', async () => {
    const { client, first, second, booking } = await setup();
    const chat = `/bookings/${booking.id}/messages`;
    await http(app, first).post(`/cleaner/jobs/${booking.id}/accept`).expect(200);
    await http(app, client).post(chat, { body: 'Kalit qo‘shnida', clientMessageId: randomUUID() }).expect(201);
    await http(app, first).post(`/cleaner/jobs/${booking.id}/release`).expect(200);
    await http(app, second).post(`/cleaner/jobs/${booking.id}/accept`).expect(200);
    expect((await http(app, second).get(chat).expect(200)).body.items).toEqual([]);
    expect((await http(app, client).get(chat).expect(200)).body.items).toHaveLength(1);
  });
});
