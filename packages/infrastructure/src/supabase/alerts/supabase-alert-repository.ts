import {
  BADGE_TYPES,
  SKILL_LEVELS,
  type AlertRepository,
  type BadgeType,
  type NoticeDetails,
  type OpenHelpRequest,
  type RepositoryResult,
  type SkillLevel,
  type SystemNoticeEntry,
  type TaskCategory,
} from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { runQuery } from '../errors';

const OPEN_HELP_COLUMNS =
  'id, occurrence_id, step_position, created_at, occurrence:occurrences!help_requests_occurrence_id_fkey!inner(child_id, task:tasks!inner(title, icon, category))';

interface OpenHelpRow {
  id: string;
  occurrence_id: string;
  step_position: number | null;
  created_at: string;
  occurrence: { child_id: string; task: { title: string; icon: string; category: TaskCategory } };
}

interface NoticeRow {
  id: string;
  seq: number;
  action: string;
  entity: string;
  entity_id: string;
  created_at: string;
  actor_id: string | null;
  actor_name: string | null;
  child_id: string | null;
  task_id: string | null;
  task_title: string | null;
  read: boolean;
  /** The occurrence's time after the change (B4-5: a guardian's postpone). */
  scheduled_at: string | null;
  /** B5-1: skill_name, level and badge, only the ones the entry has. */
  details: { skill_name?: string; level?: string; badge?: string } | null;
  pending: boolean;
}

const isSkillLevel = (value: unknown): value is SkillLevel => SKILL_LEVELS.includes(value as SkillLevel);
const isBadgeType = (value: unknown): value is BadgeType => BADGE_TYPES.includes(value as BadgeType);

function toNoticeDetails(details: NoticeRow['details']): NoticeDetails {
  return {
    skillName: details?.skill_name ?? null,
    level: isSkillLevel(details?.level) ? details.level : null,
    badge: isBadgeType(details?.badge) ? details.badge : null,
  };
}

function toOpenHelpRequest(row: OpenHelpRow): OpenHelpRequest {
  return {
    id: row.id,
    occurrenceId: row.occurrence_id,
    childId: row.occurrence.child_id,
    task: { ...row.occurrence.task },
    stepPosition: row.step_position,
    createdAt: row.created_at,
  };
}

function toSystemNoticeEntry(row: NoticeRow): SystemNoticeEntry {
  return {
    id: row.id,
    seq: row.seq,
    action: row.action,
    entity: row.entity,
    entityId: row.entity_id,
    createdAt: row.created_at,
    actor: row.actor_id ? { id: row.actor_id, name: row.actor_name ?? '' } : null,
    childId: row.child_id,
    task: row.task_id && row.task_title !== null ? { id: row.task_id, title: row.task_title } : null,
    read: row.read,
    scheduledAt: row.scheduled_at,
    details: toNoticeDetails(row.details),
    pending: row.pending,
  };
}

/**
 * The alerts center (B4-2). Help requests are read through the RLS (help_requests has no family:
 * its policy goes through the occurrence); the system's changes and the other guardians'
 * corrections come from list_system_notices, which only a guardian may call.
 */
export class SupabaseAlertRepository implements AlertRepository {
  constructor(private readonly client: DatabaseClient) {}

  listOpenHelpRequests(): RepositoryResult<OpenHelpRequest[]> {
    return runQuery(
      () =>
        this.client
          .from('help_requests')
          .select(OPEN_HELP_COLUMNS)
          .is('attended_at', null)
          .order('created_at')
          .order('id')
          .overrideTypes<OpenHelpRow[], { merge: false }>(),
      (rows) => rows.map(toOpenHelpRequest),
    );
  }

  listSystemNotices(maxCount?: number): RepositoryResult<SystemNoticeEntry[]> {
    return runQuery(
      () => this.client.rpc('list_system_notices', maxCount === undefined ? {} : { max_count: maxCount }),
      // The generated types say the columns are never null; the left join and the json make them so.
      (rows) => (rows as NoticeRow[]).map(toSystemNoticeEntry),
    );
  }

  markNoticesRead(auditIds: string[]): RepositoryResult<number> {
    return runQuery(
      () => this.client.rpc('mark_notices_read', { audit_ids: auditIds }),
      (marked) => marked,
    );
  }

  acceptConfirmationRelease(taskId: string): RepositoryResult<void> {
    return runQuery(
      () => this.client.rpc('accept_confirmation_release', { task_id: taskId }),
      () => undefined,
    );
  }

  declineConfirmationRelease(taskId: string): RepositoryResult<void> {
    return runQuery(
      () => this.client.rpc('decline_confirmation_release', { task_id: taskId }),
      () => undefined,
    );
  }

  attendHelpRequest(helpRequestId: string): RepositoryResult<void> {
    return runQuery(
      () => this.client.rpc('attend_help_request', { help_request_id: helpRequestId }),
      () => undefined,
    );
  }
}
