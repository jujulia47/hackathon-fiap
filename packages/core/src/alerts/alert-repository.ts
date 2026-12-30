// Port of the guardians' alerts center (B4-2): the children's open help requests and what the system
// did by itself (entries of the audit log with no actor). Each action is a function in the database
// (ADR-004): attend_help_request, list_system_notices and mark_notices_read.
import type { RepositoryResult } from '../errors/repository-errors';
import type { BadgeType } from '../skills/gamification';
import type { SkillLevel } from '../skills/skill-level';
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
  /** B5-1: what a level change or a badge says (the skill's name of the moment, the level, the badge). */
  details: NoticeDetails;
  /** B5-1: a release suggestion nobody answered yet (the task still asks for confirmation). */
  pending: boolean;
}

export interface NoticeDetails {
  skillName: string | null;
  /** The level after a level change. */
  level: SkillLevel | null;
  /** The badge earned. */
  badge: BadgeType | null;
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
  /**
   * B5-1, "Liberar a conferência": the task stops asking for confirmation (the child earns Confiança).
   * invalid_transition when its primary skill is no longer at the top or it no longer asks.
   */
  acceptConfirmationRelease(taskId: string): RepositoryResult<void>;
  /** B5-1, "Manter a conferência": the suggestion is answered; invalid_transition if it no longer waits. */
  declineConfirmationRelease(taskId: string): RepositoryResult<void>;
}
