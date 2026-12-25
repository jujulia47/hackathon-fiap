// snake_case <-> camelCase for occurrences.
import type { CanceledReason, HelpRequest, Occurrence, OccurrenceDetail, OccurrenceListItem } from '@hackathon/core';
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
    version: row.version,
  };
}

// The task through occurrences_task_id_fkey, in the same query: what the lists show of it, with how
// many steps it has (an aggregate of task_steps, read under its own RLS).
export const OCCURRENCE_LIST_COLUMNS =
  '*, task:tasks!occurrences_task_id_fkey(title, icon, category, steps:task_steps(count))';

export type OccurrenceListRow = OccurrenceRow & {
  task: Pick<Tables<'tasks'>, 'title' | 'icon' | 'category'> & { steps: { count: number }[] };
};

export function toOccurrenceListItem(row: OccurrenceListRow): OccurrenceListItem {
  return {
    ...toOccurrence(row),
    task: {
      title: row.task.title,
      icon: row.task.icon,
      category: row.task.category,
      stepCount: row.task.steps[0]?.count ?? 0,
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
