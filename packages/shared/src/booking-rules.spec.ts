import { describe, expect, it } from 'vitest';
import { checkSchedule, nextStatus, tashkentIso } from './booking-rules.js';

const rules = { minLeadHours: 3, maxDaysAhead: 60, workStartHour: 8, workEndHour: 20, freeCancelHours: 12 };
const now = new Date('2026-12-13T09:00:00+05:00');

describe('checkSchedule', () => {
  it('accepts a half-hour slot inside working hours', () => {
    expect(checkSchedule(new Date('2026-12-14T10:30:00+05:00'), rules, now)).toBeNull();
  });
  it.each([
    ['2026-12-13T11:00:00+05:00', 'too_soon'],
    ['2027-03-01T10:00:00+05:00', 'too_far'],
    ['2026-12-14T07:30:00+05:00', 'outside_hours'],
    ['2026-12-14T19:30:00+05:00', 'outside_hours'],
    ['2026-12-14T10:10:00+05:00', 'bad_slot'],
  ])('rejects %s as %s', (iso, reason) => {
    expect(checkSchedule(new Date(iso), rules, now)).toBe(reason);
  });
  it('rejects an invalid date', () => {
    expect(checkSchedule(new Date('nope'), rules, now)).toBe('bad_slot');
  });
});

describe('tashkentIso', () => {
  it('builds an ISO timestamp with the Tashkent offset', () => {
    expect(tashkentIso('2026-12-14', '10:30')).toBe('2026-12-14T10:30:00+05:00');
  });
});

describe('nextStatus', () => {
  it('walks the happy path', () => {
    expect(nextStatus('accept', 'pending', 'cleaner')).toBe('accepted');
    expect(nextStatus('start', 'accepted', 'cleaner')).toBe('in_progress');
    expect(nextStatus('complete', 'in_progress', 'cleaner')).toBe('completed');
  });
  it('blocks illegal transitions', () => {
    expect(nextStatus('start', 'pending', 'cleaner')).toBeNull();
    expect(nextStatus('cancel', 'completed', 'admin')).toBeNull();
    expect(nextStatus('cancel', 'in_progress', 'customer')).toBeNull();
    expect(nextStatus('accept', 'pending', 'customer')).toBeNull();
  });
  it('lets an admin cancel a job in progress', () => {
    expect(nextStatus('cancel', 'in_progress', 'admin')).toBe('cancelled');
  });
  it('returns a released job to the open pool', () => {
    expect(nextStatus('release', 'accepted', 'cleaner')).toBe('pending');
  });
});
