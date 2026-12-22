import { addDays, weekStartOf, type LocalDate } from '@hackathon/core';
import { todayIn } from '@/lib/dates/today-in';

export interface FamilyWeek {
  /** Today in the family's timezone. */
  today: LocalDate;
  /** Monday and Sunday of today's week. */
  start: LocalDate;
  end: LocalDate;
}

/**
 * The current week of the family: always in the family's timezone (from the context), never the
 * browser's. A guardian traveling sees the week as the family at home lives it.
 */
export function familyWeek(timeZone: string, now: Date = new Date()): FamilyWeek {
  const today = todayIn(timeZone, now);
  const start = weekStartOf(today);
  return { today, start, end: addDays(start, 6) };
}
