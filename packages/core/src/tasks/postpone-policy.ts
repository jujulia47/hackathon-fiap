// How many times an occurrence may be postponed.
// A child has a daily limit by mode. A guardian's postpone is always allowed and does not count.
// The limit is per task in the day, the same for recurring and one-off tasks (B4-7): the new time is
// today only, so moving a task to another day is editing it, which is the guardians'.
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';
import type { Actor, ChildMode } from './occurrence-status';

export interface PostponeInput {
  actor: Actor;
  /** Postpones of this task this child already made today. Postpones made by a guardian are not counted. */
  childPostponesToday: number;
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
  { actor, childPostponesToday }: PostponeInput,
  config: RulesConfig = DEFAULT_RULES_CONFIG,
): PostponeDecision {
  if (actor.kind === 'guardian') return { allowed: true, countsTowardLimit: false };
  if (actor.kind !== 'child') return { allowed: false, reason: 'not_allowed_for_actor' };

  return childPostponesToday < postponeLimitPerDay(actor.mode, config)
    ? { allowed: true, countsTowardLimit: true }
    : { allowed: false, reason: 'postpone_limit_reached' };
}
