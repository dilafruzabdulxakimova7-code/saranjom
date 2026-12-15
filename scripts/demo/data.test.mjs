// The demo dataset is checked against the API's own input rules before it ever reaches a database.
import {
  addressSchema, cleanerApplicationSchema, cleanerSettingsSchema, complaintSchema, contactMessageSchema,
  emailSchema, LIMITS, messageSchema, passwordSchema, phoneSchema, resolveComplaintSchema, reviewSchema, scheduleSchema,
} from '@saranjom/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ACCOUNTS, ADDRESSES, APPLICATIONS, CLEANERS, CONTACT_MESSAGES, DOCUMENTS, FAVORITES, MAIN, ORDERS, slotTime, stableUuid, timeline,
} from './data.mjs';

const ID = '00000000-0000-4000-8000-000000000000';
const account = new Map(ACCOUNTS.map((a) => [a.key, a]));
const cleaner = new Map(CLEANERS.map((c) => [c.key, c]));
const byRole = (role) => ACCOUNTS.filter((a) => a.role === role);
const main = Object.fromEntries(Object.entries(MAIN).map(([role, email]) => [role, ACCOUNTS.find((a) => a.email === email)?.key]));
const ordersOf = (key) => ORDERS.filter((o) => o.customer === key);
const jobsOf = (key) => ORDERS.filter((o) => o.cleaner === key);
const WORKED = ['accepted', 'ready', 'in_progress', 'completed'];
const OPEN = ['new', 'offered', 'accepted', 'ready', 'in_progress'];
// Any time of day the seed might be run.
const MOMENTS = ['2026-12-15T00:10:00+05:00', '2026-12-15T08:00:00+05:00', '2026-12-15T13:20:00+05:00', '2026-12-15T23:50:00+05:00'].map((t) => new Date(t));
const tashkentDay = (date) => new Date(date.getTime() + 5 * 3_600_000).toISOString().slice(0, 10);

describe('demo accounts', () => {
  it('has the three named logins, one per role', () => {
    expect(MAIN).toEqual({ admin: 'admin.demo@example.com', customer: 'mijoz.demo@example.com', cleaner: 'tozalovchi.demo@example.com' });
    for (const [role, email] of Object.entries(MAIN)) expect(ACCOUNTS.find((a) => a.email === email)?.role).toBe(role);
  });

  it('has one admin, at least five customers and five cleaners', () => {
    expect(byRole('admin')).toHaveLength(1);
    expect(byRole('customer').length).toBeGreaterThanOrEqual(5);
    expect(byRole('cleaner').length).toBeGreaterThanOrEqual(5);
    expect(CLEANERS.map((c) => c.key).sort()).toEqual(byRole('cleaner').map((a) => a.key).sort());
  });

  it('is visibly artificial: example.com addresses, "(demo)" names, numbers nobody can ring', () => {
    for (const a of ACCOUNTS) {
      expect(emailSchema.parse(a.email)).toMatch(/@example\.com$/);
      expect(a.name).toContain('(demo)');
      expect(phoneSchema.parse(a.phone)).toMatch(/^\+99800/);
    }
    expect(new Set(ACCOUNTS.map((a) => a.email)).size).toBe(ACCOUNTS.length);
    expect(new Set(ACCOUNTS.map((a) => a.key)).size).toBe(ACCOUNTS.length);
  });

  it('gives each role its own password that sign-up would accept', () => {
    const passwords = ['admin', 'customer', 'cleaner'].map((role) => new Set(byRole(role).map((a) => a.password)));
    for (const set of passwords) expect(set.size).toBe(1);
    const distinct = passwords.map((set) => [...set][0]);
    expect(new Set(distinct).size).toBe(3);
    for (const password of distinct) expect(passwordSchema.safeParse(password).success).toBe(true);
  });
});

describe('demo records pass the rules the API enforces', () => {
  it('addresses', () => {
    for (const a of ADDRESSES) {
      expect(account.has(a.customer)).toBe(true);
      expect(addressSchema.safeParse({ label: a.label, areaId: ID, street: a.street, apartment: a.apartment, notes: a.notes }).success).toBe(true);
    }
  });

  it('cleaner profiles and schedules', () => {
    for (const c of CLEANERS) {
      const settings = { bio: c.bio, experienceYears: c.experienceYears, isAvailable: true, areaIds: [ID], serviceIds: [], showPublicly: c.showPublicly };
      expect(cleanerSettingsSchema.safeParse(settings).success).toBe(true);
      expect(scheduleSchema.safeParse({ days: c.weekdays.map((weekday) => ({ weekday, startTime: c.from, endTime: c.to })) }).success).toBe(true);
    }
  });

  it('applications, including ones still waiting for the admin', () => {
    for (const a of APPLICATIONS) {
      expect(account.get(a.key)?.role).toBe('customer');
      const input = { fullName: account.get(a.key).name, phone: account.get(a.key).phone, experienceYears: a.experienceYears, about: a.about, areaIds: [ID] };
      expect(cleanerApplicationSchema.safeParse(input).success).toBe(true);
    }
    expect(APPLICATIONS.filter((a) => !a.reject).length).toBeGreaterThanOrEqual(2);
    expect(APPLICATIONS.some((a) => a.reject)).toBe(true);
    // Only cleaners and people with a waiting application may send documents.
    for (const d of DOCUMENTS) {
      const applying = APPLICATIONS.some((a) => a.key === d.owner && !a.reject);
      expect(cleaner.has(d.owner) || applying).toBe(true);
    }
    expect(DOCUMENTS.some((d) => !d.approve)).toBe(true);
  });

  it('messages, reviews, complaints and contact messages', () => {
    for (const o of ORDERS) {
      for (const [, body] of o.chat ?? []) expect(messageSchema.safeParse({ body, clientMessageId: ID }).success).toBe(true);
      if (o.review) expect(reviewSchema.safeParse({ rating: o.review.rating, comment: o.review.comment, publishConsent: o.review.consent }).success).toBe(true);
      if (o.complaint) {
        expect(complaintSchema.safeParse({ subject: o.complaint.subject, body: o.complaint.body }).success).toBe(true);
        if (o.complaint.answer) expect(resolveComplaintSchema.safeParse(o.complaint.answer).success).toBe(true);
      }
    }
    for (const m of CONTACT_MESSAGES) expect(contactMessageSchema.safeParse({ name: m.name, contact: m.contact, message: m.message }).success).toBe(true);
  });
});

describe('demo orders', () => {
  it('only name districts, services and extras that the catalog migration creates', () => {
    const sql = readFileSync(new URL('../../supabase/migrations/20261213000200_reference_data.sql', import.meta.url), 'utf8');
    const slugs = (table) => [...new RegExp(`insert into public\\.${table}[\\s\\S]*?on conflict`).exec(sql)[0].matchAll(/^\s*\('([a-z0-9-]+)'/gm)].map((m) => m[1]);
    const [areas, services, extras] = ['areas', 'services', 'service_extras'].map(slugs);
    for (const a of ADDRESSES) expect(areas).toContain(a.area);
    for (const c of [...CLEANERS, ...APPLICATIONS]) for (const a of c.areas) expect(areas).toContain(a);
    for (const c of CLEANERS) for (const s of c.services) expect(services).toContain(s);
    for (const o of ORDERS) {
      expect(services, o.key).toContain(o.service);
      for (const e of o.extras) expect(extras, o.key).toContain(e);
    }
    for (const list of Object.values(FAVORITES)) for (const s of list) expect(services).toContain(s);
  });

  it('are 20 to 30, each with its own key', () => {
    expect(ORDERS.length).toBeGreaterThanOrEqual(20);
    expect(ORDERS.length).toBeLessThanOrEqual(30);
    expect(new Set(ORDERS.map((o) => o.key)).size).toBe(ORDERS.length);
  });

  it('show the main customer every stage in 8 to 12 orders and leave room to book more', () => {
    const mine = ordersOf(main.customer);
    expect(mine.length).toBeGreaterThanOrEqual(8);
    expect(mine.length).toBeLessThanOrEqual(12);
    for (const state of ['new', 'offered', 'accepted', 'in_progress', 'completed', 'cancelled']) {
      expect(mine.map((o) => o.state)).toContain(state);
    }
    expect(mine.filter((o) => OPEN.includes(o.state)).length).toBeLessThanOrEqual(6);
    // Something to confirm and review, and something to pay, during a walk-through.
    expect(mine.some((o) => o.state === 'completed' && !o.review)).toBe(true);
    expect(mine.some((o) => o.payment === 'test_card' && !o.paid && OPEN.includes(o.state))).toBe(true);
  });

  it('give the main cleaner offers, a job to start now, upcoming, finished and cancelled work', () => {
    const jobs = jobsOf(main.cleaner);
    const count = (state) => jobs.filter((o) => o.state === state).length;
    expect(count('offered')).toBeGreaterThanOrEqual(1);
    expect(count('ready')).toBe(1);
    expect(count('accepted')).toBeGreaterThanOrEqual(1);
    expect(count('completed')).toBeGreaterThanOrEqual(5);
    expect(count('cancelled')).toBeGreaterThanOrEqual(1);
  });

  it('give every customer and cleaner some history', () => {
    for (const c of byRole('customer').filter((a) => !APPLICATIONS.some((p) => p.key === a.key))) expect(ordersOf(c.key).length).toBeGreaterThan(0);
    for (const c of byRole('cleaner')) expect(jobsOf(c.key).some((o) => o.state === 'completed')).toBe(true);
  });

  it('refer to real addresses, sizes and, where needed, a cleaner who serves that district and service', () => {
    for (const o of ORDERS) {
      const address = ADDRESSES.find((a) => a.customer === o.customer && a.label === o.address);
      expect(address, o.key).toBeDefined();
      expect(o.rooms).toBeLessThanOrEqual(LIMITS.maxRooms);
      expect(o.bathrooms).toBeLessThanOrEqual(LIMITS.maxBathrooms);
      if (WORKED.includes(o.state) || o.state === 'offered') expect(o.cleaner, o.key).toBeTruthy();
      if (o.state === 'new') expect(o.cleaner, o.key).toBeFalsy();
      if (!o.cleaner) continue;
      const c = cleaner.get(o.cleaner);
      expect(c.areas, o.key).toContain(address.area);
      if (c.services.length) expect(c.services, o.key).toContain(o.service);
    }
  });

  it('only let finished work be reviewed, and only booked cleaners be chatted with', () => {
    for (const o of ORDERS) {
      if (o.review) expect(o.state, o.key).toBe('completed');
      if (o.chat) expect(WORKED, o.key).toContain(o.state);
      if (o.complaint) expect(o.state, o.key).toBe('completed');
      if (o.state === 'cancelled') expect(o.cancel.reason).toBeTruthy();
    }
    const statuses = ORDERS.flatMap((o) => (o.complaint ? [o.complaint.answer?.status ?? 'open'] : []));
    expect(statuses).toEqual(expect.arrayContaining(['open', 'in_review', 'resolved']));
    expect(ORDERS.filter((o) => o.review?.featured && o.review.consent).length).toBeGreaterThanOrEqual(2);
    expect(ORDERS.every((o) => !o.review?.featured || o.review.consent)).toBe(true);
  });
});

describe('demo timeline', () => {
  it('puts each stage on the right side of "now", whenever the seed runs', () => {
    for (const now of MOMENTS) {
      for (const o of ORDERS) {
        const at = slotTime(o, now).getTime();
        const label = `${o.key} at ${now.toISOString()}`;
        expect(at % 1_800_000, label).toBe(0);
        if (o.state === 'completed') expect(at, label).toBeLessThan(now.getTime());
        if (o.state === 'in_progress') expect(at, label).toBeLessThanOrEqual(now.getTime());
        if (['new', 'offered', 'accepted'].includes(o.state)) expect(at, label).toBeGreaterThan(now.getTime() + 3_600_000);
        // The job to start: the API allows it from an hour before.
        if (o.state === 'ready') expect(Math.abs(at - now.getTime()), label).toBeLessThanOrEqual(1_800_000);
      }
    }
  });

  it('never gives a cleaner two jobs on one day, so no two can overlap', () => {
    for (const now of MOMENTS) {
      const seen = new Set();
      for (const o of ORDERS.filter((x) => x.cleaner && x.state !== 'cancelled')) {
        const key = `${o.cleaner} ${tashkentDay(slotTime(o, now))}`;
        expect(seen.has(key), `${o.key}: ${key} at ${now.toISOString()}`).toBe(false);
        seen.add(key);
      }
    }
  });

  it('keeps the story of an order in order and never dates a past event in the future', () => {
    for (const now of MOMENTS) {
      for (const o of ORDERS) {
        const t = timeline(o, now, 600);
        const happened = [t.createdAt, t.acceptedAt, t.startedAt, t.completedAt, t.reviewedAt].filter(Boolean).map((d) => d.getTime());
        expect(happened, o.key).toEqual([...happened].sort((a, b) => a - b));
        for (const time of happened) expect(time, `${o.key} at ${now.toISOString()}`).toBeLessThanOrEqual(now.getTime());
        if (t.cancelledAt) expect(t.cancelledAt.getTime()).toBeLessThanOrEqual(now.getTime());
        expect(t.endsAt.getTime() - t.scheduledAt.getTime()).toBe(600 * 60_000);
      }
    }
  });

  it('spreads orders so that the daily, weekly and monthly charts all have something to show', () => {
    const now = MOMENTS[2];
    const created = ORDERS.map((o) => timeline(o, now, 120).createdAt);
    const within = (days) => created.filter((d) => now.getTime() - d.getTime() < days * 86_400_000).length;
    expect(within(14)).toBeGreaterThanOrEqual(8);
    expect(new Set(created.map((d) => tashkentDay(d).slice(0, 7))).size).toBeGreaterThanOrEqual(3);
  });
});

describe('stable ids', () => {
  it('are UUIDs that stay the same between runs, so a second run creates nothing twice', () => {
    expect(stableUuid('order:m01')).toBe(stableUuid('order:m01'));
    expect(stableUuid('order:m01')).not.toBe(stableUuid('order:m02'));
    expect(stableUuid('order:m01')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
