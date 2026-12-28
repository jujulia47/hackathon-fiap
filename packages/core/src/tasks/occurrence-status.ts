// Life cycle of a task occurrence: which actions move it between statuses, and who may act.
// Time always comes in as a parameter (now); the rules never read the clock.
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';
import { addDays, type LocalDate } from './local-date';
import { checkPostpone } from './postpone-policy';
import type { RuleErrorCode } from './rule-errors';

export const OCCURRENCE_STATUSES = [
  'todo',
  'in_progress',
  'paused',
  'awaiting_confirmation',
  'in_review',
  'done',
  'not_done',
  'canceled',
] as const;

export type OccurrenceStatus = (typeof OCCURRENCE_STATUSES)[number];

export const FINAL_STATUSES: readonly OccurrenceStatus[] = ['done', 'not_done', 'canceled'];

/**
 * Final for the screens: nothing the child or a guardian does moves the occurrence again.
 * One exception, by the system only: an occurrence canceled because its task changed
 * (canceledReason 'task_changed') is reactivated to todo when the task is due again that day.
 */
export function isFinalStatus(status: OccurrenceStatus): boolean {
  return FINAL_STATUSES.includes(status);
}

export type ChildMode = 'child' | 'teen';

export type Actor = { kind: 'child'; mode: ChildMode } | { kind: 'guardian' } | { kind: 'system' };

export const OCCURRENCE_ACTIONS = [
  'start',
  'pause',
  'resume',
  'complete',
  'postpone',
  'skip_today',
  'approve',
  'request_revision',
  'adjust',
  'correct',
  'cancel',
  'return_to_todo',
  'expire',
  'reactivate',
] as const;

export type OccurrenceAction = (typeof OCCURRENCE_ACTIONS)[number];

/** Codes applyTransition can return. The full list, with the database-only ones, is RULE_ERROR_CODES. */
export type TransitionErrorCode = Exclude<RuleErrorCode, 'not_found' | 'invalid_input' | 'version_conflict'>;

export interface TransitionError {
  code: TransitionErrorCode;
  action: OccurrenceAction;
  from: OccurrenceStatus;
}

export type TransitionResult =
  | { ok: true; status: OccurrenceStatus }
  | { ok: false; error: TransitionError };

/**
 * Why an occurrence was canceled. 'task_changed': the task stopped being due today. 'not_chosen':
 * another option of its "Escolha 1 de 3" group was chosen that day (B4-4); it leaves the day and
 * never becomes not_done.
 */
export type CanceledReason = 'task_changed' | 'not_chosen';

/** What the rules need to know about the occurrence. Each field is only read by some actions. */
export interface OccurrenceState {
  status: OccurrenceStatus;
  /** complete: whether a guardian must confirm before the occurrence is done. */
  requiresConfirmation: boolean;
  /** approve by the system: when the occurrence entered awaiting_confirmation. */
  awaitingConfirmationSince?: Date | null;
  /** correct: when the occurrence became done (approval, or completion without confirmation). */
  doneAt?: Date | null;
  /** approve: when it was approved. Approving a done occurrence that has it gives already_approved. */
  approvedAt?: Date | null;
  /** postpone by a child: postpones this child already made today. */
  childPostponesToday?: number;
  /** postpone of a one-off task: today in the family's timezone. */
  today?: LocalDate;
  /** postpone of a one-off task: its due date. Null or missing for recurring tasks. */
  dueDate?: LocalDate | null;
  /** reactivate: why the occurrence was canceled. Null or missing when a guardian canceled it. */
  canceledReason?: CanceledReason | null;
}

export interface TransitionInput {
  occurrence: OccurrenceState;
  action: OccurrenceAction;
  actor: Actor;
  now: Date;
}

const HOUR_MS = 60 * 60 * 1000;
const NOT_FINAL = OCCURRENCE_STATUSES.filter((status) => !isFinalStatus(status));

const isChild = (actor: Actor) => actor.kind === 'child';
const isGuardian = (actor: Actor) => actor.kind === 'guardian';
const isSystem = (actor: Actor) => actor.kind === 'system';

interface Rule {
  from: readonly OccurrenceStatus[];
  allowed: (actor: Actor) => boolean;
  to: (occurrence: OccurrenceState) => OccurrenceStatus;
}

const RULES: Record<OccurrenceAction, Rule> = {
  start: { from: ['todo'], allowed: isChild, to: () => 'in_progress' },
  pause: { from: ['in_progress'], allowed: isChild, to: () => 'paused' },
  resume: { from: ['paused'], allowed: isChild, to: () => 'in_progress' },
  complete: {
    from: ['in_progress'],
    allowed: isChild,
    to: (occurrence) => (occurrence.requiresConfirmation ? 'awaiting_confirmation' : 'done'),
  },
  postpone: {
    from: ['todo', 'paused'],
    allowed: (actor) => isChild(actor) || isGuardian(actor),
    to: () => 'todo',
  },
  skip_today: {
    from: ['todo'],
    allowed: (actor) => actor.kind === 'child' && actor.mode === 'teen',
    to: () => 'not_done',
  },
  approve: {
    from: ['awaiting_confirmation'],
    allowed: (actor) => isGuardian(actor) || isSystem(actor),
    to: () => 'done',
  },
  request_revision: { from: ['awaiting_confirmation'], allowed: isGuardian, to: () => 'in_review' },
  adjust: { from: ['in_review'], allowed: isChild, to: () => 'in_progress' },
  correct: { from: ['done'], allowed: isGuardian, to: () => 'in_review' },
  cancel: { from: NOT_FINAL, allowed: isGuardian, to: () => 'canceled' },
  return_to_todo: { from: ['paused'], allowed: isSystem, to: () => 'todo' },
  expire: { from: ['todo', 'in_progress', 'paused', 'in_review'], allowed: isSystem, to: () => 'not_done' },
  reactivate: { from: ['canceled'], allowed: isSystem, to: () => 'todo' },
};

function hoursBetween(start: Date, end: Date): number {
  return (end.getTime() - start.getTime()) / HOUR_MS;
}

/** Conditions that depend on time or counters, checked after status and actor. */
function conditionError(
  { occurrence, action, actor, now }: TransitionInput,
  config: RulesConfig,
): TransitionErrorCode | null {
  if (action === 'postpone') {
    const decision = checkPostpone(
      {
        actor,
        childPostponesToday: occurrence.childPostponesToday ?? 0,
        today: occurrence.today,
        dueDate: occurrence.dueDate,
      },
      config,
    );
    return decision.allowed ? null : decision.reason;
  }
  if (action === 'approve' && actor.kind === 'system') {
    const since = occurrence.awaitingConfirmationSince;
    const waited = since ? hoursBetween(since, now) >= config.autoApprovalAfterHours : false;
    return waited ? null : 'too_early_for_auto_approval';
  }
  if (action === 'reactivate') {
    return occurrence.canceledReason === 'task_changed' ? null : 'invalid_transition';
  }
  if (action === 'correct') {
    const doneAt = occurrence.doneAt;
    const open = doneAt ? hoursBetween(doneAt, now) <= config.correctionWindowHours : false;
    return open ? null : 'correction_window_closed';
  }
  return null;
}

/**
 * The new status, or the first rule that blocks the action. Checks run in this order:
 * the current status (already_approved for an approved occurrence, else invalid_transition),
 * the actor (not_allowed_for_actor), then the time and counter conditions.
 */
export function applyTransition(
  input: TransitionInput,
  config: RulesConfig = DEFAULT_RULES_CONFIG,
): TransitionResult {
  const { occurrence, action, actor } = input;
  const rule = RULES[action];
  const fail = (code: TransitionErrorCode): TransitionResult => ({
    ok: false,
    error: { code, action, from: occurrence.status },
  });

  if (action === 'approve' && occurrence.status === 'done' && occurrence.approvedAt) {
    return fail('already_approved');
  }
  if (!rule.from.includes(occurrence.status)) return fail('invalid_transition');
  if (!rule.allowed(actor)) return fail('not_allowed_for_actor');
  const code = conditionError(input, config);
  if (code) return fail(code);
  return { ok: true, status: rule.to(occurrence) };
}

export function canTransition(input: TransitionInput, config: RulesConfig = DEFAULT_RULES_CONFIG): boolean {
  return applyTransition(input, config).ok;
}

/** True once a paused occurrence has waited pausedReturnMinutes: the system returns it to todo. */
export function isPausedReturnDue(
  pausedAt: Date,
  now: Date,
  config: RulesConfig = DEFAULT_RULES_CONFIG,
): boolean {
  return now.getTime() - pausedAt.getTime() >= config.pausedReturnMinutes * 60 * 1000;
}

/**
 * Last local day the occurrence stays open. Once that day ends in the family's timezone, the
 * system expires it: todo, in_progress and paused at the end of the occurrence's own day,
 * in_review at the end of the day after the review started. Null for statuses that do not
 * expire (awaiting_confirmation waits for the automatic approval; the final statuses).
 */
export function lastOpenDate(
  status: OccurrenceStatus,
  dates: { occurrenceDate: LocalDate; reviewStartedOn?: LocalDate | null },
): LocalDate | null {
  if (status === 'todo' || status === 'in_progress' || status === 'paused') return dates.occurrenceDate;
  if (status === 'in_review') return addDays(dates.reviewStartedOn ?? dates.occurrenceDate, 1);
  return null;
}
