import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addAddress, anonClient, createUser, db, http, order, privateArea, slot, startApp, type TestUser } from './helpers.js';

/** What a browser holding only the public key (or a user's own token) can do directly against Supabase. */
let app: NestExpressApplication;
let alice: TestUser;
let bob: TestUser;
let bookingId: string;

beforeAll(async () => {
  app = await startApp();
  [alice, bob] = await Promise.all([createUser(), createUser()]);
  const address = await addAddress(app, alice, await privateArea());
  bookingId = (await http(app, alice).post('/bookings', order(address, { scheduledAt: slot(6) })).expect(201)).body.id;
});
afterAll(async () => {
  await app.close();
  await db.end();
});

const PRIVATE_TABLES = [
  'profiles', 'addresses', 'bookings', 'messages', 'notifications', 'booking_events', 'booking_photos', 'reviews', 'complaints',
  'cleaner_profiles', 'cleaner_applications', 'cleaner_areas', 'cleaner_schedule', 'payments', 'payment_events',
  'push_subscriptions', 'contact_messages', 'audit_logs', 'favorite_services', 'cleaner_services', 'cleaner_documents', 'message_reads',
];

describe('row level security', () => {
  it('lets anyone read the active catalog and public settings only', async () => {
    const anon = anonClient();
    expect((await anon.from('services').select('slug')).data!.length).toBeGreaterThan(0);
    const keys = (await anon.from('system_settings').select('key')).data!.map((r) => r.key);
    expect(keys).toContain('booking');
    expect(keys).not.toContain('commission');
  });

  it.each(PRIVATE_TABLES)('gives an anonymous visitor nothing from %s', async (table) => {
    const { data, error } = await anonClient().from(table).select('*').limit(1);
    expect(data).toBeNull();
    expect(error?.code).toBe('42501');
  });

  it("shows a user their own profile and nobody else's", async () => {
    expect((await bob.client.from('profiles').select('id')).data).toEqual([{ id: bob.id }]);
  });

  // The API hides the street, note and chat from a cleaner who has not accepted; a direct read would not.
  it.each(['bookings', 'addresses', 'messages'])('gives even the owner no direct read of %s', async (table) => {
    const { data, error } = await alice.client.from(table).select('*').limit(1);
    expect(data).toBeNull();
    expect(error?.code).toBe('42501');
  });

  it('forbids every direct write, including a role change', async () => {
    const role = await bob.client.from('profiles').update({ role: 'admin' }).eq('id', bob.id);
    expect(role.error?.code).toBe('42501');
    const price = await alice.client.from('bookings').update({ price_total: 1 }).eq('id', bookingId);
    expect(price.error?.code).toBe('42501');
    expect((await alice.client.from('bookings').delete().eq('id', bookingId)).error?.code).toBe('42501');
    const insert = await anonClient().from('services').insert({ slug: 'x1', name_uz: 'x', name_ru: 'x', base_price: 1, base_minutes: 60 });
    expect(insert.error?.code).toBe('42501');
    expect((await db.query('select role from public.profiles where id = $1', [bob.id])).rows[0].role).toBe('customer');
  });

  it('keeps the photo bucket closed to browsers', async () => {
    const upload = await alice.client.storage.from('booking-photos').upload(`${bookingId}/before/x.jpg`, Buffer.from('x'), { contentType: 'image/jpeg' });
    expect(upload.error).not.toBeNull();
    expect((await alice.client.storage.from('booking-photos').list(bookingId)).data ?? []).toEqual([]);
  });
});
