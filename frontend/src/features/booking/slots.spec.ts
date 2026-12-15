import { describe, expect, it } from 'vitest';
import { slotsFor, tashkentDate } from './slots';

const rules = { minLeadHours: 3, maxDaysAhead: 60, workStartHour: 8, workEndHour: 20, freeCancelHours: 12 };
const now = new Date('2026-12-13T14:10:00+05:00');

describe('slotsFor', () => {
  it('offers the whole working day for a later date', () => {
    const slots = slotsFor('2026-12-14', rules, now);
    expect(slots[0]).toBe('08:00');
    expect(slots.at(-1)).toBe('19:00');
    expect(slots).toHaveLength(23);
  });
  it('hides slots inside the lead time today', () => {
    expect(slotsFor('2026-12-13', rules, now)[0]).toBe('17:30');
  });
  it('is empty for a past date or no date', () => {
    expect(slotsFor('2026-12-01', rules, now)).toEqual([]);
    expect(slotsFor('', rules, now)).toEqual([]);
  });
  it('gives the Tashkent date, which differs from UTC late at night', () => {
    expect(tashkentDate(0, new Date('2026-12-13T21:00:00Z'))).toBe('2026-12-14');
  });
});
