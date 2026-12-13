import type { BookingRulesConfig, BookingStatus, Role } from './domain.js';

/** Uzbekistan has a fixed UTC+5 offset (no daylight saving). */
export const TASHKENT_OFFSET_MINUTES = 300;
export const START_EARLY_MINUTES = 60;

export function tashkentIso(date: string, time: string): string {
  return `${date}T${time}:00+05:00`;
}

function tashkentMinutesOfDay(date: Date): number {
  const shifted = new Date(date.getTime() + TASHKENT_OFFSET_MINUTES * 60_000);
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
}

export type ScheduleProblem = 'too_soon' | 'too_far' | 'outside_hours' | 'bad_slot';

export function checkSchedule(start: Date, rules: BookingRulesConfig, now = new Date()): ScheduleProblem | null {
  const time = start.getTime();
  if (Number.isNaN(time) || time % (30 * 60_000) !== 0) return 'bad_slot';
  if (time < now.getTime() + rules.minLeadHours * 3_600_000) return 'too_soon';
  if (time > now.getTime() + rules.maxDaysAhead * 86_400_000) return 'too_far';
  const minutes = tashkentMinutesOfDay(start);
  if (minutes < rules.workStartHour * 60 || minutes > rules.workEndHour * 60 - 60) return 'outside_hours';
  return null;
}

export type BookingAction = 'accept' | 'release' | 'start' | 'complete' | 'cancel' | 'assign';

const TRANSITIONS: Record<BookingAction, Partial<Record<Role, Partial<Record<BookingStatus, BookingStatus>>>>> = {
  accept: { cleaner: { pending: 'accepted' } },
  release: { cleaner: { pending: 'pending', accepted: 'pending' } },
  start: { cleaner: { accepted: 'in_progress' } },
  complete: { cleaner: { in_progress: 'completed' } },
  cancel: {
    customer: { pending: 'cancelled', accepted: 'cancelled' },
    admin: { pending: 'cancelled', accepted: 'cancelled', in_progress: 'cancelled' },
  },
  // A job in progress keeps its status: this is how an admin hands stuck work to another cleaner.
  assign: { admin: { pending: 'pending', accepted: 'pending', in_progress: 'in_progress' } },
};

/** Returns the resulting status, or null when the role may not do this in the current status. */
export function nextStatus(action: BookingAction, current: BookingStatus, role: Role): BookingStatus | null {
  return TRANSITIONS[action][role]?.[current] ?? null;
}
