import { describe, expect, it } from 'vitest';
import { addressSchema, createBookingSchema, passwordSchema, phoneSchema, scheduleSchema, updateProfileSchema } from './schemas.js';

const uuid = '7b6f6c1a-2f55-4a8e-9a54-0d0f1c2b3a4d';

describe('schemas', () => {
  it('normalises a phone number', () => {
    expect(phoneSchema.parse('+998 (90) 123-45-67')).toBe('+998901234567');
    expect(phoneSchema.safeParse('12ab').success).toBe(false);
  });
  it('rejects unknown fields so a role cannot be smuggled in', () => {
    expect(updateProfileSchema.safeParse({ fullName: 'Ali Valiyev', role: 'admin' }).success).toBe(false);
  });
  it('requires letters and digits in a password', () => {
    expect(passwordSchema.safeParse('abcdefgh').success).toBe(false);
    expect(passwordSchema.safeParse('12345678').success).toBe(false);
    expect(passwordSchema.safeParse('abc12345').success).toBe(true);
  });
  it('rejects duplicate extras and a timestamp without offset', () => {
    const base = { serviceSlug: 'deep', rooms: 2, bathrooms: 1, extraSlugs: [], addressId: uuid, scheduledAt: '2026-12-20T10:00:00+05:00', paymentMethod: 'cash', idempotencyKey: uuid, expectedTotal: 1 };
    expect(createBookingSchema.safeParse(base).success).toBe(true);
    expect(createBookingSchema.safeParse({ ...base, extraSlugs: ['oven', 'oven'] }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...base, scheduledAt: '2026-12-20T10:00:00' }).success).toBe(false);
  });
  it('rejects a blank street', () => {
    expect(addressSchema.safeParse({ label: 'Uy', areaId: uuid, street: '   ' }).success).toBe(false);
  });
  it('rejects a working day that ends before it starts or repeats', () => {
    expect(scheduleSchema.safeParse({ days: [{ weekday: 1, startTime: '18:00', endTime: '09:00' }] }).success).toBe(false);
    const day = { weekday: 1, startTime: '09:00', endTime: '18:00' };
    expect(scheduleSchema.safeParse({ days: [day, day] }).success).toBe(false);
  });
});

describe('pushSubscriptionSchema', () => {
  const keys = { p256dh: 'p'.repeat(40), auth: 'a'.repeat(22) };
  it.each(['https://fcm.googleapis.com/fcm/send/abc', 'https://web.push.apple.com/abc', 'https://wns2-par02p.notify.windows.com/w/?token=1'])(
    'accepts %s',
    async (endpoint) => {
      const { pushSubscriptionSchema } = await import('./schemas.js');
      expect(pushSubscriptionSchema.safeParse({ endpoint, keys }).success).toBe(true);
    },
  );
  it.each(['https://169.254.169.254/latest', 'https://localhost/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.example/x', 'https://evil.example/https://fcm.googleapis.com/'])(
    'rejects %s',
    async (endpoint) => {
      const { pushSubscriptionSchema } = await import('./schemas.js');
      expect(pushSubscriptionSchema.safeParse({ endpoint, keys }).success).toBe(false);
    },
  );
});
