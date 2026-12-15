import { type BookingRulesConfig, checkSchedule, tashkentIso } from '@saranjom/shared';

/** Half-hour start times that are still bookable on the given date (Tashkent time). */
export function slotsFor(date: string, rules: BookingRulesConfig, now = new Date()): string[] {
  if (!date) return [];
  const slots: string[] = [];
  for (let minutes = rules.workStartHour * 60; minutes <= rules.workEndHour * 60 - 60; minutes += 30) {
    const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    if (checkSchedule(new Date(tashkentIso(date, time)), rules, now) === null) slots.push(time);
  }
  return slots;
}

/** yyyy-mm-dd in Tashkent, `days` from now. */
export function tashkentDate(days = 0, now = new Date()): string {
  return new Date(now.getTime() + 5 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);
}
