// Rules of the alerts center (B4-2): which changes (the system's, and since B4-3 the other guardians'
// corrections) become notices and of what kind, how many alerts are unread, and how long ago
// something happened, said in one unit.
import type { OpenHelpRequest, SystemNoticeEntry } from './alert-repository';

/**
 * The changes the center knows how to say, by the audit log's action and entity. Others
 * (the kinds of later blocks: the shop's exchanges) are left out until they get a kind here.
 */
export const SYSTEM_NOTICE_KINDS = {
  auto_approved: { action: 'approve', entity: 'occurrence' },
  expired: { action: 'expire', entity: 'occurrence' },
  returned_to_todo: { action: 'return_to_todo', entity: 'occurrence' },
  canceled_by_routine: { action: 'cancel', entity: 'occurrence' },
  reactivated: { action: 'reactivate', entity: 'occurrence' },
  confirmation_released: { action: 'release_confirmation', entity: 'task' },
  confirmation_restored: { action: 'restore_confirmation', entity: 'task' },
  device_disconnected: { action: 'revoke_inactive_device', entity: 'device' },
  /** By another guardian (B4-3): "Ana corrigiu a aprovação de Arrumar a mochila". */
  approval_corrected: { action: 'correct', entity: 'occurrence' },
  /** By another guardian (B4-5): "Ana mudou o horário de hoje de Arrumar a mochila para 16h30". */
  time_changed: { action: 'postpone', entity: 'occurrence' },
  /** B5-1: "Organização de Luísa subiu para com lembrete" (details: the skill and the new level). */
  level_up: { action: 'level_up', entity: 'skill' },
  level_down: { action: 'level_down', entity: 'skill' },
  /** B5-1: "Luísa ganhou o carimbo Por conta própria · Organização" (details: the badge and the skill). */
  badge_earned: { action: 'award_badge', entity: 'badge' },
  /** B5-1: with "Liberar a conferência" and "Manter a conferência" while it waits (pending). */
  confirmation_release_suggested: { action: 'suggest_release_confirmation', entity: 'task' },
  /** B5-1: the level fell and the guardians had released the confirmation themselves (or a correction moved it). */
  confirmation_restore_suggested: { action: 'suggest_restore_confirmation', entity: 'task' },
} as const satisfies Record<string, { action: string; entity: string }>;

export type SystemNoticeKind = keyof typeof SYSTEM_NOTICE_KINDS;

export interface SystemNotice extends SystemNoticeEntry {
  kind: SystemNoticeKind;
}

const KIND_BY_ACTION = new Map<string, SystemNoticeKind>(
  (Object.entries(SYSTEM_NOTICE_KINDS) as [SystemNoticeKind, { action: string; entity: string }][]).map(
    ([kind, { action, entity }]) => [`${entity}:${action}`, kind],
  ),
);

/** The kind of a system's change, or null when the center does not show it. */
export function systemNoticeKind(action: string, entity: string): SystemNoticeKind | null {
  return KIND_BY_ACTION.get(`${entity}:${action}`) ?? null;
}

/** The entries the center shows, each with its kind, in the order given (newest first). */
export function toSystemNotices(entries: readonly SystemNoticeEntry[]): SystemNotice[] {
  return entries.flatMap((entry) => {
    const kind = systemNoticeKind(entry.action, entry.entity);
    return kind ? [{ ...entry, kind }] : [];
  });
}

/**
 * What the menu's counter says: every open help request (it waits for someone) and every notice
 * this guardian has not read. Entries the center does not show do not count.
 */
export function unreadAlertCount(helpRequests: readonly OpenHelpRequest[], entries: readonly SystemNoticeEntry[]): number {
  return helpRequests.length + toSystemNotices(entries).filter((notice) => !notice.read).length;
}

export type ElapsedUnit = 'now' | 'minute' | 'hour' | 'day';

/** How long ago, in the largest whole unit: "agora", "há 5 minutos", "há 2 horas", "há 3 dias". */
export interface Elapsed {
  unit: ElapsedUnit;
  /** 0 for now; at least 1 otherwise. */
  value: number;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Less than a minute (or a moment in the future, a clock a little ahead) is now. */
export function elapsedSince(isoDateTime: string, nowMs: number): Elapsed {
  const elapsed = nowMs - Date.parse(isoDateTime);
  if (!Number.isFinite(elapsed) || elapsed < MINUTE) return { unit: 'now', value: 0 };
  if (elapsed < HOUR) return { unit: 'minute', value: Math.floor(elapsed / MINUTE) };
  if (elapsed < DAY) return { unit: 'hour', value: Math.floor(elapsed / HOUR) };
  return { unit: 'day', value: Math.floor(elapsed / DAY) };
}
