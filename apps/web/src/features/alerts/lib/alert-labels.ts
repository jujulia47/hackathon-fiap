import { elapsedSince, type SystemNotice, type SystemNoticeKind } from '@hackathon/core';
import type { IconName } from '@/components/icons';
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
};

/**
 * One sentence: "Arrumar a mochila de Luísa foi confirmada automaticamente depois de 24 horas.",
 * "Ana corrigiu a aprovação de Arrumar a mochila de Luísa. …".
 */
export function noticeLine(notice: SystemNotice, childName: (childId: string) => string | null): string {
  const child = (notice.childId && childName(notice.childId)) || text.system.someone;
  const title = notice.task?.title ?? text.system.someTask;
  const guardian = notice.actor?.name || text.system.someGuardian;
  return text.system.kinds[notice.kind](child, title, guardian);
}
