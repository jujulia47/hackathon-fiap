// Rules of the child's "Meu dia": which occurrence is "Agora", how the day splits into periods and
// which greeting goes with each period. Time always comes in as a parameter; the rules never read the clock.
import { DAY_PERIODS, dayPeriod, type DayPeriod } from '../preferences/preferences';
import type { OccurrenceStatus } from './occurrence-status';

/** What the rules read of an occurrence: its status and when it is scheduled (ISO date-time). */
export interface DayOccurrence {
  status: OccurrenceStatus;
  scheduledAt: string;
}

const time = (occurrence: DayOccurrence) => new Date(occurrence.scheduledAt).getTime();
const byTime = <T extends DayOccurrence>(a: T, b: T) => time(a) - time(b);

/**
 * The occurrence of the "Agora" card, in this order:
 * 1. one already started: in progress, or paused (in progress first; then the earliest);
 * 2. one in review, waiting for the child's adjustment (the earliest);
 * 3. the most recent todo whose time has already come ("Ainda dá tempo"); at the same time, the
 *    first in the list;
 * 4. the next todo of the day.
 * Canceled, done, not done and awaiting confirmation never take it: there is nothing for the child
 * to do there. Null when nothing is left.
 */
export function pickNowOccurrence<T extends DayOccurrence>(occurrences: readonly T[], now: Date): T | null {
  const sorted = [...occurrences].sort(byTime);
  const started =
    sorted.find((occurrence) => occurrence.status === 'in_progress') ??
    sorted.find((occurrence) => occurrence.status === 'paused');
  if (started) return started;

  const inReview = sorted.find((occurrence) => occurrence.status === 'in_review');
  if (inReview) return inReview;

  const todo = sorted.filter((occurrence) => occurrence.status === 'todo');
  const due = todo.filter((occurrence) => time(occurrence) <= now.getTime());
  if (due.length > 0) {
    // The most recent time; at the same time, the first in the list (the order a group's tasks
    // were put in, B4-4: arrangeChildDay sorts them, and these sorts are stable).
    const latest = time(due[due.length - 1]!);
    return due.find((occurrence) => time(occurrence) === latest)!;
  }
  return todo.find((occurrence) => time(occurrence) > now.getTime()) ?? null;
}

/** True when a todo occurrence's time has already come: the card says "Ainda dá tempo". */
export function isPastTime(occurrence: DayOccurrence, now: Date): boolean {
  return occurrence.status === 'todo' && time(occurrence) <= now.getTime();
}

export interface DayProgress {
  /** Done, or done and waiting for a guardian's check: the child's part is over. */
  done: number;
  /** Everything of the day except canceled (canceled leaves the child's day). */
  total: number;
}

/**
 * The progress ring of "Meu dia" ("2 de 6 feitas hoje"). Awaiting confirmation counts as done: the
 * child finished, and the check is the guardians' part. Not done stays in the total, not in done.
 */
export function dayProgress(occurrences: readonly Pick<DayOccurrence, 'status'>[]): DayProgress {
  const ofTheDay = occurrences.filter((occurrence) => occurrence.status !== 'canceled');
  const done = ofTheDay.filter((occurrence) => occurrence.status === 'done' || occurrence.status === 'awaiting_confirmation');
  return { done: done.length, total: ofTheDay.length };
}

export interface PeriodGroup<T> {
  period: DayPeriod;
  occurrences: T[];
}

/**
 * The day's occurrences by period of their scheduled time in the family's time zone, with the same
 * hours as dayPeriod (morning 5h-12h, afternoon 12h-17h, evening 17h-19h, night 19h-5h). Always
 * the four periods, in the order of the day, each sorted by time; a screen leaves the empty ones out.
 * Something before 5h counts as night, as dayPeriod says, and goes in the night group.
 */
export function groupByPeriod<T extends DayOccurrence>(occurrences: readonly T[], timeZone: string): PeriodGroup<T>[] {
  const groups = DAY_PERIODS.map((period) => ({ period, occurrences: [] as T[] }));
  for (const occurrence of [...occurrences].sort(byTime)) {
    const period = dayPeriod(new Date(occurrence.scheduledAt), timeZone);
    groups.find((group) => group.period === period)!.occurrences.push(occurrence);
  }
  return groups;
}

export const GREETINGS = ['good_morning', 'good_afternoon', 'good_night'] as const;
export type Greeting = (typeof GREETINGS)[number];

/** The greeting of the period, as a key (the text lives in each app): good afternoon also in the evening. */
export function greetingFor(period: DayPeriod): Greeting {
  if (period === 'morning') return 'good_morning';
  if (period === 'night') return 'good_night';
  return 'good_afternoon';
}
