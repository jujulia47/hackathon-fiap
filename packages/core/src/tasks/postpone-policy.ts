// How many times an occurrence may be postponed.
// A child has a daily limit by mode. A guardian's postpone is always allowed and does not count.
// A one-off task (with a due date) may be postponed without a daily limit until its due date.
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';
import { compareLocalDates, type LocalDate } from './local-date';
import type { Actor, ChildMode } from './occurrence-status';

export interface PostponeInput {
  actor: Actor;
  /** Postpones this child already made today. Postpones made by a guardian are not counted. */
  childPostponesToday: number;
  /** Today in the family's timezone. Needed for one-off tasks. */
  today?: LocalDate;
  /** Due date of a one-off task; null or missing for recurring tasks. */
  dueDate?: LocalDate | null;
}

export type PostponeDecision =
  | { allowed: true; countsTowardLimit: boolean }
  | { allowed: false; reason: 'not_allowed_for_actor' | 'postpone_limit_reached' };

export function postponeLimitPerDay(mode: ChildMode, config: RulesConfig = DEFAULT_RULES_CONFIG): number {
  return config.postponeLimitPerDay[mode];
}

/** Only a child's postpones count toward the daily limit. */
export function countsTowardPostponeLimit(actor: Actor): boolean {
  return actor.kind === 'child';
}

export function checkPostpone(
  { actor, childPostponesToday, today, dueDate }: PostponeInput,
  config: RulesConfig = DEFAULT_RULES_CONFIG,
): PostponeDecision {
  if (actor.kind === 'guardian') return { allowed: true, countsTowardLimit: false };
  if (actor.kind !== 'child') return { allowed: false, reason: 'not_allowed_for_actor' };

  // Before the due date the daily limit does not apply. On the due date it does, like any day.
  if (dueDate && today && compareLocalDates(today, dueDate) < 0) {
    return { allowed: true, countsTowardLimit: true };
  }
  if (dueDate && today && compareLocalDates(today, dueDate) > 0) {
    return { allowed: false, reason: 'postpone_limit_reached' };
  }

  return childPostponesToday < postponeLimitPerDay(actor.mode, config)
    ? { allowed: true, countsTowardLimit: true }
    : { allowed: false, reason: 'postpone_limit_reached' };
}
