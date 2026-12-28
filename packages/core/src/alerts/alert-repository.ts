// Port of the guardians' alerts center (B4-2): the children's open help requests and what the system
// did by itself (entries of the audit log with no actor). Each action is a function in the database
// (ADR-004): attend_help_request, list_system_notices and mark_notices_read.
import type { RepositoryResult } from '../errors/repository-errors';
import type { TaskCategory } from '../tasks/task-repository';

/** A help request nobody attended yet, with what the center needs to say it in one line. */
export interface OpenHelpRequest {
  id: string;
  occurrenceId: string;
  childId: string;
  task: { title: string; icon: string; category: TaskCategory };
  /** The step the child was on, if any (positions start at 0). */
  stepPosition: number | null;
  /** ISO date-time. */
  createdAt: string;
}

/**
 * An entry of the audit log the center shows, as list_system_notices returns it: written by the
 * system (actor null) or, since B4-3, a correction by another guardian. The action and entity are
 * the log's own words; systemNoticeKind turns the known ones into a kind.
 */
export interface SystemNoticeEntry {
  /** The audit entry's id: what mark_notices_read takes. */
  id: string;
  /** Order of writing (the log's sequence), newest first in the list. */
  seq: number;
  action: string;
  entity: string;
  entityId: string;
  /** ISO date-time. */
  createdAt: string;
  /** Who made the change: null for the system; another guardian for a correction. */
  actor: { id: string; name: string } | null;
  /** The child it is about, when the entry says one. */
  childId: string | null;
  /** The task it is about (the task itself, or the task of the occurrence). */
  task: { id: string; title: string } | null;
  /** Whether the calling guardian already read it. */
  read: boolean;
  /** An occurrence's time after the change (ISO): the new time of a postpone. Null otherwise. */
  scheduledAt: string | null;
}

export interface AlertRepository {
  /** The family's help requests not attended yet, oldest first. */
  listOpenHelpRequests(): RepositoryResult<OpenHelpRequest[]>;
  /** The system's changes of the family, newest first; at most maxCount (1 to 100, default 50). */
  listSystemNotices(maxCount?: number): RepositoryResult<SystemNoticeEntry[]>;
  /** Marks as read by the calling guardian; returns how many were marked now. */
  markNoticesRead(auditIds: string[]): RepositoryResult<number>;
  /** The child's phone then shows "A ajuda chegou!". Attending one already attended changes nothing. */
  attendHelpRequest(helpRequestId: string): RepositoryResult<void>;
}
