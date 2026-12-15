import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addAddress, createUser, db, http, order, privateArea, slot, startApp, type TestUser } from './helpers.js';

let app: NestExpressApplication;
let admin: TestUser;
beforeAll(async () => {
  app = await startApp();
  admin = await createUser('admin');
});
afterAll(async () => {
  await app.close();
  await db.end();
});

describe('cleaner applications', () => {
  it('turns a customer into a cleaner only after approval, and releases jobs on demotion', async () => {
    const area = await privateArea();
    const applicant = await createUser();
    const form = { fullName: 'Nodira Aliyeva', phone: '+998901112233', experienceYears: 3, about: 'Uch yil tozalovchi bo‘lib ishlaganman', areaIds: [area] };
    await http(app, applicant).post('/cleaner-application', { ...form, areaIds: [randomUUID()] }).expect(400);
    await http(app, applicant).post('/cleaner-application', form).expect(201);
    await http(app, applicant).post('/cleaner-application', form).expect(409);
    await http(app, applicant).get('/cleaner/jobs').expect(403);

    const pending = (await http(app, admin).get('/admin/applications?status=pending').expect(200)).body;
    const mine = pending.find((a: { userId: string }) => a.userId === applicant.id);
    await http(app, applicant).post(`/admin/applications/${mine.id}/review`, { decision: 'approve' }).expect(403);
    await http(app, admin).post(`/admin/applications/${mine.id}/review`, { decision: 'approve' }).expect(200);
    await http(app, admin).post(`/admin/applications/${mine.id}/review`, { decision: 'reject' }).expect(409);

    expect((await http(app, applicant).get('/me').expect(200)).body.role).toBe('cleaner');
    expect((await http(app, applicant).get('/cleaner/profile').expect(200)).body.areaIds).toEqual([area]);
    const schedule = { days: [{ weekday: 1, startTime: '09:00', endTime: '18:00' }] };
    expect((await http(app, applicant).put('/cleaner/schedule', schedule).expect(200)).body.schedule).toEqual(schedule.days);

    const customer = await createUser();
    const address = await addAddress(app, customer, area);
    const booking = (await http(app, customer).post('/bookings', order(address, { scheduledAt: slot(4) })).expect(201)).body;
    await http(app, applicant).post(`/cleaner/jobs/${booking.id}/accept`).expect(200);
    await http(app, admin).patch(`/admin/users/${applicant.id}`, { role: 'customer' }).expect(200);
    const after = (await http(app, customer).get(`/bookings/${booking.id}`).expect(200)).body;
    expect(after).toMatchObject({ status: 'pending', cleaner: null });
  });
});

describe('administration', () => {
  it('manages the catalog and records it in the audit log', async () => {
    const slug = `t-${randomUUID().slice(0, 8)}`;
    const service = {
      slug, nameUz: 'Sinov', nameRu: 'Тест', descriptionUz: '', descriptionRu: '', basePrice: 1000, pricePerRoom: 0,
      pricePerBathroom: 0, baseMinutes: 60, minutesPerRoom: 0, minutesPerBathroom: 0, isActive: true, sort: 99,
    };
    const { id } = (await http(app, admin).post('/admin/services', service).expect(201)).body;
    await http(app, admin).post('/admin/services', service).expect(409);
    await http(app, admin).post('/admin/services', { ...service, slug: `${slug}x`, basePrice: -1 }).expect(400);
    await http(app, admin).put(`/admin/services/${id}`, { ...service, basePrice: 2000, isActive: false }).expect(200);
    const catalog = (await http(app, admin).get('/admin/catalog').expect(200)).body;
    expect(catalog.services.find((s: { id: string }) => s.id === id)).toMatchObject({ basePrice: 2000, isActive: false });
    const log = (await http(app, admin).get('/admin/audit').expect(200)).body;
    expect(log[0]).toMatchObject({ action: 'services.update', entityId: id });
    await db.query('delete from public.services where id = $1', [id]);
  });

  it('keeps the commission private and validates settings', async () => {
    const settings = (await http(app, admin).get('/admin/settings').expect(200)).body;
    await http(app, admin).put('/admin/settings', { booking: { ...settings.booking, workEndHour: 1 } }).expect(400);
    await http(app, admin).put('/admin/settings', { commission: settings.commission }).expect(204);
    const row = await db.query(`select is_public from public.system_settings where key = 'commission'`);
    expect(row.rows[0].is_public).toBe(false);
  });

  it('serves analytics, user search and announcements', async () => {
    const analytics = (await http(app, admin).get('/admin/analytics').expect(200)).body;
    expect(analytics.daily).toHaveLength(14);
    expect(analytics.totals.customers).toBeGreaterThan(0);
    const users = (await http(app, admin).get(`/admin/users?q=${encodeURIComponent(admin.email)}`).expect(200)).body;
    expect(users).toHaveLength(1);
    const sent = (await http(app, admin).post('/admin/announcements', { audience: 'cleaners', title: 'Salom', body: 'Sinov e’loni' }).expect(200)).body;
    expect(sent.recipients).toBeGreaterThanOrEqual(0);
  });

  it('accepts a public contact message and lets only admins read it', async () => {
    const name = `Guest ${randomUUID().slice(0, 6)}`;
    await http(app).post('/contact', { name, contact: '+998900000000', message: 'Narx haqida savolim bor' }).expect(204);
    await http(app).post('/contact', { name: 'a', contact: '', message: '' }).expect(400);
    await http(app).get('/admin/contact-messages').expect(401);
    const list = (await http(app, admin).get('/admin/contact-messages').expect(200)).body;
    expect(list.some((m: { name: string }) => m.name === name)).toBe(true);
  });
});
