import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES_CONFIG } from '../rules-config';
import {
  OCCURRENCE_STATUSES,
  applyTransition,
  canTransition,
  isFinalStatus,
  isPausedReturnDue,
  lastOpenDate,
  type Actor,
  type OccurrenceAction,
  type OccurrenceState,
  type OccurrenceStatus,
  type TransitionErrorCode,
} from './occurrence-status';

const child: Actor = { kind: 'child', mode: 'child' };
const teen: Actor = { kind: 'child', mode: 'teen' };
const guardian: Actor = { kind: 'guardian' };
const system: Actor = { kind: 'system' };

const now = new Date('2026-12-20T15:00:00Z');
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 60 * 60 * 1000);

function occurrence(status: OccurrenceStatus, extra: Partial<OccurrenceState> = {}): OccurrenceState {
  return { status, requiresConfirmation: false, ...extra };
}

function run(action: OccurrenceAction, actor: Actor, state: OccurrenceState) {
  return applyTransition({ occurrence: state, action, actor, now });
}

function expectStatus(action: OccurrenceAction, actor: Actor, state: OccurrenceState, to: OccurrenceStatus) {
  expect(run(action, actor, state)).toEqual({ ok: true, status: to });
}

function expectError(
  action: OccurrenceAction,
  actor: Actor,
  state: OccurrenceState,
  code: TransitionErrorCode,
) {
  expect(run(action, actor, state)).toEqual({
    ok: false,
    error: { code, action, from: state.status },
  });
}

describe('final statuses', () => {
  it('are done, not_done and canceled', () => {
    expect(OCCURRENCE_STATUSES.filter(isFinalStatus)).toEqual(['done', 'not_done', 'canceled']);
  });
});

describe('allowed transitions', () => {
  it('start: todo → in_progress by the child', () => {
    expectStatus('start', child, occurrence('todo'), 'in_progress');
  });

  it('pause: in_progress → paused by the child', () => {
    expectStatus('pause', child, occurrence('in_progress'), 'paused');
  });

  it('resume: paused → in_progress by the child', () => {
    expectStatus('resume', child, occurrence('paused'), 'in_progress');
  });

  it('complete: in_progress → done without confirmation', () => {
    expectStatus('complete', child, occurrence('in_progress'), 'done');
  });

  it('complete: in_progress → awaiting_confirmation when confirmation is required', () => {
    expectStatus(
      'complete',
      teen,
      occurrence('in_progress', { requiresConfirmation: true }),
      'awaiting_confirmation',
    );
  });

  it('postpone: todo → todo and paused → todo by the child within the limit', () => {
    expectStatus('postpone', child, occurrence('todo', { childPostponesToday: 0 }), 'todo');
    expectStatus('postpone', teen, occurrence('paused', { childPostponesToday: 1 }), 'todo');
  });

  it('postpone: by the guardian past the child limit', () => {
    expectStatus('postpone', guardian, occurrence('todo', { childPostponesToday: 5 }), 'todo');
    expectStatus('postpone', guardian, occurrence('paused', { childPostponesToday: 5 }), 'todo');
  });

  it('skip_today: todo → not_done by a teen', () => {
    expectStatus('skip_today', teen, occurrence('todo'), 'not_done');
  });

  it('approve: awaiting_confirmation → done by the guardian at any time', () => {
    const state = occurrence('awaiting_confirmation', { awaitingConfirmationSince: hoursAgo(1) });
    expectStatus('approve', guardian, state, 'done');
  });

  it('approve: by the system after exactly 24h or more', () => {
    expectStatus('approve', system, occurrence('awaiting_confirmation', { awaitingConfirmationSince: hoursAgo(24) }), 'done');
    expectStatus('approve', system, occurrence('awaiting_confirmation', { awaitingConfirmationSince: hoursAgo(30) }), 'done');
  });

  it('request_revision: awaiting_confirmation → in_review by the guardian', () => {
    expectStatus('request_revision', guardian, occurrence('awaiting_confirmation'), 'in_review');
  });

  it('adjust: in_review → in_progress by the child', () => {
    expectStatus('adjust', child, occurrence('in_review'), 'in_progress');
  });

  it('correct: done → in_review by the guardian up to 24h after done', () => {
    expectStatus('correct', guardian, occurrence('done', { doneAt: hoursAgo(2) }), 'in_review');
    expectStatus('correct', guardian, occurrence('done', { doneAt: hoursAgo(24) }), 'in_review');
  });

  it('cancel: every status that is not final → canceled by the guardian', () => {
    for (const status of OCCURRENCE_STATUSES.filter((status) => !isFinalStatus(status))) {
      expectStatus('cancel', guardian, occurrence(status), 'canceled');
    }
  });

  it('return_to_todo: paused → todo by the system', () => {
    expectStatus('return_to_todo', system, occurrence('paused'), 'todo');
  });

  it('expire: todo, in_progress, paused and in_review → not_done by the system', () => {
    expectStatus('expire', system, occurrence('todo'), 'not_done');
    expectStatus('expire', system, occurrence('in_progress'), 'not_done');
    expectStatus('expire', system, occurrence('paused'), 'not_done');
    expectStatus('expire', system, occurrence('in_review'), 'not_done');
  });

  it('reactivate: canceled → todo by the system when the task changed', () => {
    expectStatus('reactivate', system, occurrence('canceled', { canceledReason: 'task_changed' }), 'todo');
  });
});

describe('denied transitions', () => {
  it('child: cannot approve, cancel, correct or expire', () => {
    expectError('approve', child, occurrence('awaiting_confirmation'), 'not_allowed_for_actor');
    expectError('cancel', teen, occurrence('todo'), 'not_allowed_for_actor');
    expectError('correct', child, occurrence('done', { doneAt: hoursAgo(1) }), 'not_allowed_for_actor');
    expectError('expire', child, occurrence('todo'), 'not_allowed_for_actor');
  });

  it('child in child mode: cannot skip today', () => {
    expectError('skip_today', child, occurrence('todo'), 'not_allowed_for_actor');
  });

  it('guardian: cannot do the child actions', () => {
    expectError('start', guardian, occurrence('todo'), 'not_allowed_for_actor');
    expectError('complete', guardian, occurrence('in_progress'), 'not_allowed_for_actor');
    expectError('skip_today', guardian, occurrence('todo'), 'not_allowed_for_actor');
    expectError('expire', guardian, occurrence('todo'), 'not_allowed_for_actor');
  });

  it('system: cannot start, postpone, cancel or request a revision', () => {
    expectError('start', system, occurrence('todo'), 'not_allowed_for_actor');
    expectError('postpone', system, occurrence('todo'), 'not_allowed_for_actor');
    expectError('cancel', system, occurrence('todo'), 'not_allowed_for_actor');
    expectError('request_revision', system, occurrence('awaiting_confirmation'), 'not_allowed_for_actor');
  });

  it('reactivate: invalid_transition without the task_changed reason', () => {
    expectError('reactivate', system, occurrence('canceled'), 'invalid_transition');
    expectError('reactivate', system, occurrence('canceled', { canceledReason: null }), 'invalid_transition');
  });

  it('reactivate: only the system, never the child or the guardian', () => {
    const changed = occurrence('canceled', { canceledReason: 'task_changed' });
    expectError('reactivate', child, changed, 'not_allowed_for_actor');
    expectError('reactivate', teen, changed, 'not_allowed_for_actor');
    expectError('reactivate', guardian, changed, 'not_allowed_for_actor');
  });

  it('reactivate: only from canceled', () => {
    expectError('reactivate', system, occurrence('not_done', { canceledReason: 'task_changed' }), 'invalid_transition');
    expectError('reactivate', system, occurrence('todo'), 'invalid_transition');
  });

  it('rejects actions from a status that does not allow them', () => {
    expectError('start', child, occurrence('in_progress'), 'invalid_transition');
    expectError('complete', child, occurrence('todo'), 'invalid_transition');
    expectError('approve', guardian, occurrence('in_review'), 'invalid_transition');
    expectError('expire', system, occurrence('awaiting_confirmation'), 'invalid_transition');
    expectError('return_to_todo', system, occurrence('todo'), 'invalid_transition');
  });

  it('checks the status before the actor', () => {
    expectError('approve', child, occurrence('todo'), 'invalid_transition');
  });

  it('cannot cancel a final status', () => {
    for (const status of ['done', 'not_done', 'canceled'] as const) {
      expectError('cancel', guardian, occurrence(status), 'invalid_transition');
    }
  });

  it('postpone_limit_reached for a child past the daily limit', () => {
    expectError('postpone', child, occurrence('todo', { childPostponesToday: 1 }), 'postpone_limit_reached');
    expectError('postpone', teen, occurrence('paused', { childPostponesToday: 2 }), 'postpone_limit_reached');
  });

  it('too_early_for_auto_approval before 24h or without the waiting start', () => {
    const almost = occurrence('awaiting_confirmation', { awaitingConfirmationSince: hoursAgo(23.99) });
    expectError('approve', system, almost, 'too_early_for_auto_approval');
    expectError('approve', system, occurrence('awaiting_confirmation'), 'too_early_for_auto_approval');
  });

  it('correction_window_closed after 24h or without the done time', () => {
    expectError('correct', guardian, occurrence('done', { doneAt: hoursAgo(24.01) }), 'correction_window_closed');
    expectError('correct', guardian, occurrence('done'), 'correction_window_closed');
  });
});

describe('already_approved', () => {
  it('approving an approved occurrence gives already_approved, for guardian and system', () => {
    const approved = occurrence('done', { approvedAt: hoursAgo(1), doneAt: hoursAgo(1) });
    expectError('approve', guardian, approved, 'already_approved');
    expectError('approve', system, approved, 'already_approved');
  });

  it('a done occurrence that was never approved still gives invalid_transition', () => {
    expectError('approve', guardian, occurrence('done', { doneAt: hoursAgo(1) }), 'invalid_transition');
  });
});

describe('canTransition', () => {
  it('mirrors applyTransition', () => {
    expect(canTransition({ occurrence: occurrence('todo'), action: 'start', actor: child, now })).toBe(true);
    expect(canTransition({ occurrence: occurrence('todo'), action: 'start', actor: guardian, now })).toBe(false);
  });

  it('uses a custom config', () => {
    const input = {
      occurrence: occurrence('awaiting_confirmation', { awaitingConfirmationSince: hoursAgo(2) }),
      action: 'approve' as const,
      actor: system,
      now,
    };
    expect(canTransition(input)).toBe(false);
    expect(
      canTransition(input, {
        ...DEFAULT_RULES_CONFIG,
        autoApprovalAfterHours: 1,
      }),
    ).toBe(true);
  });
});

describe('lastOpenDate', () => {
  it('todo, in_progress and paused stay open until the end of their own day', () => {
    expect(lastOpenDate('todo', { occurrenceDate: '2026-12-17' })).toBe('2026-12-17');
    expect(lastOpenDate('in_progress', { occurrenceDate: '2026-12-17' })).toBe('2026-12-17');
    expect(lastOpenDate('paused', { occurrenceDate: '2026-12-17' })).toBe('2026-12-17');
  });

  it('in_review stays open until the end of the day after the review started', () => {
    expect(
      lastOpenDate('in_review', { occurrenceDate: '2026-12-17', reviewStartedOn: '2026-12-18' }),
    ).toBe('2026-12-19');
    expect(lastOpenDate('in_review', { occurrenceDate: '2026-12-31', reviewStartedOn: '2026-12-31' })).toBe(
      '2027-01-01',
    );
  });

  it('awaiting_confirmation and the final statuses do not expire', () => {
    expect(lastOpenDate('awaiting_confirmation', { occurrenceDate: '2026-12-17' })).toBeNull();
    expect(lastOpenDate('done', { occurrenceDate: '2026-12-17' })).toBeNull();
  });
});

describe('isPausedReturnDue', () => {
  it('returns to todo at 60 minutes, not at 59', () => {
    expect(isPausedReturnDue(new Date(now.getTime() - 59 * 60 * 1000), now)).toBe(false);
    expect(isPausedReturnDue(new Date(now.getTime() - 60 * 60 * 1000), now)).toBe(true);
  });
});
