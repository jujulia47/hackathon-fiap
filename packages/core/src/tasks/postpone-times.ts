// When a postponed task may go (B4-5): today only, after now and before the family's day ends, as
// postpone_occurrence checks. The suggested times of the sheet and the dialog ("daqui a 15 min",
// "depois do almoço") and the bounds of "Outro horário" come from here, so the phone and the web
// offer the same times. The child's limit is checkPostpone (postpone-policy.ts).
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';
import type { RepositoryResult } from '../errors/repository-errors';
import type { LocalDate } from './local-date';
import type { Occurrence } from './occurrence-repository';
import type { ChildMode, OccurrenceStatus } from './occurrence-status';
import { checkPostpone } from './postpone-policy';

/** A time of the day in the family's time zone. */
export interface LocalTime {
  hour: number;
  minute: number;
}

export type PostponeSuggestionKind = 'in_15' | 'in_30' | 'in_60' | 'after_lunch' | 'after_dinner';

export interface PostponeSuggestion {
  kind: PostponeSuggestionKind;
  /** ISO instant. */
  at: string;
  /** The same time in the family's time zone, for the label ("16h30"). */
  local: LocalTime;
}

export interface PostponeOccurrenceInput {
  occurrenceId: string;
  /** ISO instant, today in the family's time zone, after now. */
  newTime: string;
}

/** postpone_occurrence: a child within the limit, a guardian without one (ADR-004). */
export interface PostponeRepository {
  /** Idempotent for the same time right after the same person's postpone (a double tap). */
  postponeOccurrence(input: PostponeOccurrenceInput): RepositoryResult<Occurrence>;
}

/** The suggestions' steps, in minutes from now. */
const IN_MINUTES: readonly [PostponeSuggestionKind, number][] = [
  ['in_15', 15],
  ['in_30', 30],
  ['in_60', 60],
];

/**
 * After the meals: offered while the meal is still ahead (lunch in the morning, dinner in the
 * afternoon and the end of the day). Suggestions only: the database checks the day, not the meals.
 */
export const MEAL_TIMES: Readonly<Record<'after_lunch' | 'after_dinner', LocalTime>> = Object.freeze({
  after_lunch: Object.freeze({ hour: 13, minute: 30 }),
  after_dinner: Object.freeze({ hour: 20, minute: 30 }),
});

/** The suggestions and the custom time move in steps of 5 minutes ("16h35", never "16h37"). */
export const POSTPONE_STEP_MINUTES = 5;

/** The latest time of the day a task may go to: 23h55, before the day close at midnight. */
export const LATEST_POSTPONE_TIME: LocalTime = Object.freeze({ hour: 23, minute: 55 });

function partsIn(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: value('year'), month: value('month'), day: value('day'), hour: value('hour'), minute: value('minute') };
}

const pad = (value: number) => String(value).padStart(2, '0');

/** The local date and time of the instant in the time zone. */
export function localDateTimeIn(instant: Date, timeZone: string): { date: LocalDate; time: LocalTime } {
  const { year, month, day, hour, minute } = partsIn(instant, timeZone);
  return { date: `${year}-${pad(month)}-${pad(day)}` as LocalDate, time: { hour, minute } };
}

/** The instant of a local date and time in the time zone (offsets and their changes included). */
export function instantAt(date: LocalDate, time: LocalTime, timeZone: string): Date {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const wanted = Date.UTC(year, month - 1, day, time.hour, time.minute);
  let guess = wanted;
  // Two rounds settle the offset, also on the day it changes.
  for (let round = 0; round < 2; round += 1) {
    const seen = partsIn(new Date(guess), timeZone);
    const seenAsUtc = Date.UTC(seen.year, seen.month - 1, seen.day, seen.hour, seen.minute);
    guess += wanted - seenAsUtc;
  }
  return new Date(guess);
}

const minutesOf = (time: LocalTime) => time.hour * 60 + time.minute;
const timeOf = (minutes: number): LocalTime => ({ hour: Math.floor(minutes / 60), minute: minutes % 60 });

/** Up to the next step of 5 minutes (an exact step stays). */
function roundUpToStep(minutes: number): number {
  return Math.ceil(minutes / POSTPONE_STEP_MINUTES) * POSTPONE_STEP_MINUTES;
}

export type PostponeTimeProblem = 'past' | 'other_day';

/** checkPostponeTime in postpone_occurrence: today in the family's day, after now. Null when fine. */
export function checkPostponeTime(newTime: Date, now: Date, timeZone: string): PostponeTimeProblem | null {
  if (localDateTimeIn(newTime, timeZone).date !== localDateTimeIn(now, timeZone).date) return 'other_day';
  if (newTime.getTime() <= now.getTime()) return 'past';
  return null;
}

/**
 * The bounds of "Outro horário": from the next step of 5 minutes after now (at least a minute
 * ahead) to 23h55. Null when the day has no time left.
 */
export function customPostponeBounds(now: Date, timeZone: string): { earliest: LocalTime; latest: LocalTime } | null {
  const { time } = localDateTimeIn(now, timeZone);
  const earliest = roundUpToStep(minutesOf(time) + 1);
  if (earliest > minutesOf(LATEST_POSTPONE_TIME)) return null;
  return { earliest: timeOf(earliest), latest: LATEST_POSTPONE_TIME };
}

/**
 * The sheet's suggestions, in order: in 15 minutes, 30 minutes and 1 hour (rounded up to 5
 * minutes), then after lunch (in the morning) or after dinner (in the afternoon and the end of the
 * day), each only if it is still today, before 23h55, and later than the one before it.
 */
export function postponeSuggestions(now: Date, timeZone: string): PostponeSuggestion[] {
  const { date, time } = localDateTimeIn(now, timeZone);
  const nowMinutes = minutesOf(time);
  const latest = minutesOf(LATEST_POSTPONE_TIME);
  const candidates: [PostponeSuggestionKind, number][] = IN_MINUTES.map(([kind, minutes]) => [kind, roundUpToStep(nowMinutes + minutes)]);
  for (const kind of ['after_lunch', 'after_dinner'] as const) {
    const meal = minutesOf(MEAL_TIMES[kind]);
    // Lunch is offered until 12h (the morning), dinner from 12h until 19h30.
    const open = kind === 'after_lunch' ? nowMinutes < 12 * 60 : nowMinutes >= 12 * 60 && nowMinutes < meal - 60;
    if (open) candidates.push([kind, meal]);
  }

  const suggestions: PostponeSuggestion[] = [];
  let previous = nowMinutes;
  for (const [kind, minutes] of candidates) {
    if (minutes > latest || minutes <= previous) continue;
    previous = minutes;
    const local = timeOf(minutes);
    suggestions.push({ kind, local, at: instantAt(date, local, timeZone).toISOString() });
  }
  return suggestions;
}

/** Statuses a postpone takes (assert_transition): todo and paused. */
export const POSTPONABLE_STATUSES: readonly OccurrenceStatus[] = ['todo', 'paused'];

export type ChildPostponeState =
  /** "Adiar" shows. */
  | { kind: 'available'; left: number }
  /** The limit of the day was used: the button gives way to a gentle sentence. */
  | { kind: 'limit_reached' }
  /** Not in a state that postpones (started, done, in review…): nothing to say. */
  | { kind: 'not_postponable' };

/** What the child's phone offers for an occurrence: "Adiar", the limit's sentence, or nothing. */
export function childPostponeState(
  occurrence: Pick<Occurrence, 'status' | 'childPostponeCount'>,
  mode: ChildMode,
  config: RulesConfig = DEFAULT_RULES_CONFIG,
): ChildPostponeState {
  if (!POSTPONABLE_STATUSES.includes(occurrence.status)) return { kind: 'not_postponable' };
  const decision = checkPostpone({ actor: { kind: 'child', mode }, childPostponesToday: occurrence.childPostponeCount }, config);
  if (!decision.allowed) return { kind: 'limit_reached' };
  return { kind: 'available', left: config.postponeLimitPerDay[mode] - occurrence.childPostponeCount };
}
