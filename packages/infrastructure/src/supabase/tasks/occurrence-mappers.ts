// snake_case <-> camelCase for occurrences.
import type { CanceledReason, Occurrence, OccurrenceListItem } from '@hackathon/core';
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
