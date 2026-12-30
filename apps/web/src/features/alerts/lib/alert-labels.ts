import { elapsedSince, type SystemNotice, type SystemNoticeKind } from '@hackathon/core';
import type { IconName } from '@/components/icons';
import { timeIn } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';

const text = messages.alerts;

/** "agora", "há 5 minutos", "há 2 horas", "há 3 dias". */
export function elapsedLabel(instant: string, now: Date = new Date()): string {
  const { unit, value } = elapsedSince(instant, now.getTime());
  return unit === 'now' ? text.elapsed.now : text.elapsed[unit](value);
}

/** The icon of each kind of the system's changes. */
export const NOTICE_ICONS: Record<SystemNoticeKind, IconName> = {
  auto_approved: 'stamp',
  expired: 'clock',
  returned_to_todo: 'undo',
  canceled_by_routine: 'calendar',
  reactivated: 'calendar',
  confirmation_released: 'check',
  confirmation_restored: 'stamp',
  device_disconnected: 'sign-out',
  approval_corrected: 'pencil',
  time_changed: 'postpone',
  level_up: 'arrow-up',
  level_down: 'arrow-down',
  badge_earned: 'stamp',
  confirmation_release_suggested: 'key',
  confirmation_restore_suggested: 'lock',
};

/**
 * One sentence: "Arrumar a mochila de Luísa foi confirmada automaticamente depois de 24 horas.",
 * "Ana corrigiu a aprovação de Arrumar a mochila de Luísa. …", "Ana mudou o horário de hoje de … para 16:30.",
 * "Organização de Luísa subiu para com lembrete.", "Luísa ganhou o carimbo Por conta própria · Organização.".
 */
export function noticeLine(notice: SystemNotice, childName: (childId: string) => string | null, timeZone?: string): string {
  const child = (notice.childId && childName(notice.childId)) || text.system.someone;
  const title = notice.task?.title ?? text.system.someTask;
  const guardian = notice.actor?.name || text.system.someGuardian;
  // A guardian's postpone (B4-5) says the new time, in the family's time zone.
  const time = notice.scheduledAt && timeZone ? timeIn(notice.scheduledAt, timeZone) : null;
  // B5-1: the skill's name of the moment, the level reached and the badge.
  const skill = notice.details.skillName ?? text.system.someSkill;
  const level = notice.details.level ? text.system.levels[notice.details.level] : text.system.someLevel;
  const badgeName = notice.details.badge ? text.system.badges[notice.details.badge] : text.system.someBadge;
  const badge = notice.details.skillName ? text.system.badgeOfSkill(badgeName, notice.details.skillName) : badgeName;
  return text.system.kinds[notice.kind]({ child, title, guardian, time, skill, level, badge });
}
