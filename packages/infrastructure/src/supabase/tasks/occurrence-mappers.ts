// snake_case <-> camelCase for occurrences.
import {
  isRuleErrorCode,
  markFor,
  readAlreadyApprovedDetail,
  type BatchApprovalItem,
  type CanceledReason,
  type ConfirmationItem,
  type HelpRequest,
  type Occurrence,
  type OccurrenceDetail,
  type OccurrenceListItem,
} from '@hackathon/core';
import { camelizeKeys } from '../case';
import type { Tables } from '../database.types';

// occurrence_mark_for is a computed field (a function), not a column: select('*') does not bring it.
export type OccurrenceRow = Omit<Tables<'occurrences'>, 'occurrence_mark_for'>;

export function toOccurrence(row: OccurrenceRow): Occurrence {
  return {
    id: row.id,
    taskId: row.task_id,
    childId: row.child_id,
    day: row.day,
    scheduledAt: row.scheduled_at,
    status: row.status,
    crystals: row.crystals,
    needsConfirmation: row.needs_confirmation,
    postponeCount: row.postpone_count,
    childPostponeCount: row.child_postpone_count,
    remindersSent: row.reminders_sent,
    revisionCount: row.revision_count,
    revisionNote: row.revision_note,
    correctionCount: row.correction_count,
    mark: row.mark,
    completedStepPositions: row.completed_step_positions,
    doneAt: row.done_at,
    approvedAt: row.approved_at,
    approvedBy: row.approved_by,
    awaitingConfirmationSince: row.awaiting_confirmation_since,
    pausedAt: row.paused_at,
    reviewStartedOn: row.review_started_on,
    // A check in the database allows only the reasons of the core.
    canceledReason: row.canceled_reason as CanceledReason | null,
    missedChoice: row.missed_choice,
    version: row.version,
  };
}

// The task through occurrences_task_id_fkey, in the same query: what the lists show of it, with how
// many steps it has (an aggregate of task_steps, read under its own RLS).
export const OCCURRENCE_LIST_COLUMNS =
  '*, task:tasks!occurrences_task_id_fkey(title, icon, category, choice_group_id, choice_position, steps:task_steps(count))';

export type OccurrenceListRow = OccurrenceRow & {
  task: Pick<Tables<'tasks'>, 'title' | 'icon' | 'category' | 'choice_group_id' | 'choice_position'> & { steps: { count: number }[] };
};

export function toOccurrenceListItem(row: OccurrenceListRow): OccurrenceListItem {
  return {
    ...toOccurrence(row),
    task: {
      title: row.task.title,
      icon: row.task.icon,
      category: row.task.category,
      stepCount: row.task.steps[0]?.count ?? 0,
      choiceGroupId: row.task.choice_group_id,
      choicePosition: row.task.choice_position,
    },
  };
}

// One occurrence for the guided task: its task with the steps and the suggested time, and its help
// requests, in the same query (each table under its own RLS).
export const OCCURRENCE_DETAIL_COLUMNS =
  '*, task:tasks!occurrences_task_id_fkey(title, icon, category, timer_minutes, steps:task_steps(position, text)), ' +
  'help_requests(id, occurrence_id, step_position, created_at, attended_at)';

export type HelpRequestRow = Pick<
  Tables<'help_requests'>,
  'id' | 'occurrence_id' | 'step_position' | 'created_at' | 'attended_at'
>;

export type OccurrenceDetailRow = OccurrenceRow & {
  task: Pick<Tables<'tasks'>, 'title' | 'icon' | 'category' | 'timer_minutes'> & {
    steps: Pick<Tables<'task_steps'>, 'position' | 'text'>[];
  };
  help_requests: HelpRequestRow[];
};

export function toHelpRequest(row: HelpRequestRow): HelpRequest {
  return {
    id: row.id,
    occurrenceId: row.occurrence_id,
    stepPosition: row.step_position,
    createdAt: row.created_at,
    attendedAt: row.attended_at,
  };
}

export function toOccurrenceDetail(row: OccurrenceDetailRow): OccurrenceDetail {
  return {
    ...toOccurrence(row),
    task: {
      title: row.task.title,
      icon: row.task.icon,
      category: row.task.category,
      timerMinutes: row.task.timer_minutes,
      steps: [...row.task.steps].sort((a, b) => a.position - b.position).map(({ position, text }) => ({ position, text })),
    },
    helpRequests: [...row.help_requests].sort((a, b) => a.created_at.localeCompare(b.created_at)).map(toHelpRequest),
  };
}

// The confirmation queue (B4-1): the list columns and how many help requests the occurrence has
// (read under their own RLS). The mark approving gives comes from markFor, the core's copy of the
// rule of the database's occurrence_mark_for, which is not granted to users; the integration test
// of the queue checks that the mark stored on approval is the one listed.
export const CONFIRMATION_COLUMNS = `${OCCURRENCE_LIST_COLUMNS}, help:help_requests(count)`;

export type ConfirmationRow = OccurrenceListRow & { help: { count: number }[] };

export function toConfirmationItem(row: ConfirmationRow): ConfirmationItem {
  const item = toOccurrenceListItem(row);
  // The query asks only for awaiting_confirmation, which always has the time (a check in the table).
  if (item.status !== 'awaiting_confirmation' || !item.awaitingConfirmationSince) {
    throw new Error(`occurrence ${row.id} is not awaiting confirmation`);
  }
  const expectedMark = markFor({
    helpRequested: (row.help[0]?.count ?? 0) > 0,
    childPostpones: item.childPostponeCount,
    remindersSent: item.remindersSent,
    revisions: item.revisionCount,
  });
  return { ...item, status: 'awaiting_confirmation', awaitingConfirmationSince: item.awaitingConfirmationSince, expectedMark };
}

/** A row of approve_occurrences. */
export interface BatchApprovalRow {
  occurrence_id: string;
  result: string;
  error_code: string | null;
  detail: unknown;
}

/** An unknown result or error code is a bug of the contract: it throws, and runQuery reports it. */
export function toBatchApprovalItem(row: BatchApprovalRow): BatchApprovalItem {
  const occurrenceId = row.occurrence_id;
  if (row.result === 'approved') return { occurrenceId, result: 'approved' };
  if (row.result === 'already_approved') {
    return { occurrenceId, result: 'already_approved', detail: readAlreadyApprovedDetail(camelizeKeys(row.detail)) };
  }
  if (row.result === 'error' && isRuleErrorCode(row.error_code)) return { occurrenceId, result: 'failed', code: row.error_code };
  throw new Error(`unknown approve_occurrences result: ${row.result} ${String(row.error_code)}`);
}
