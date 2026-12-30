// The sentences of the guardian's area on the phone (B4-8), the same as the web's: how long ago,
// what the system changed, when the child completed, what an approval did.
import { addDays, elapsedSince, type BatchApprovalSummary, type SystemNotice } from '@hackathon/core';

import { formatHour, localDateIn } from '@/lib/time/family-time';
import { messages } from '@/messages/pt-BR';

const alerts = messages.guardian.alerts;
const confirmations = messages.guardian.confirmations;

/** "agora", "há 5 minutos", "há 2 horas", "há 3 dias". */
export function elapsedLabel(instant: string, now: Date = new Date()): string {
  const { unit, value } = elapsedSince(instant, now.getTime());
  return unit === 'now' ? alerts.elapsed.now : alerts.elapsed[unit](value);
}

/**
 * One sentence per notice: "Arrumar a mochila de Luísa foi confirmada automaticamente depois de 24
 * horas.", "Ana mudou o horário de hoje de … para 16h30.".
 */
export function noticeLine(notice: SystemNotice, childName: (childId: string) => string | null, timeZone: string): string {
  const child = (notice.childId && childName(notice.childId)) || alerts.system.someone;
  const title = notice.task?.title ?? alerts.system.someTask;
  const guardian = notice.actor?.name || alerts.system.someGuardian;
  const time = notice.scheduledAt ? formatHour(new Date(notice.scheduledAt), timeZone) : null;
  // B5-1: the skill's name of the moment, the level reached and the badge.
  const skill = notice.details.skillName ?? alerts.system.someSkill;
  const level = notice.details.level ? alerts.system.levels[notice.details.level] : alerts.system.someLevel;
  const badgeName = notice.details.badge ? alerts.system.badges[notice.details.badge] : alerts.system.someBadge;
  const badge = notice.details.skillName ? alerts.system.badgeOfSkill(badgeName, notice.details.skillName) : badgeName;
  return alerts.system.kinds[notice.kind]({ child, title, guardian, time, skill, level, badge });
}

/** "Concluída hoje às 19h02", "Concluída ontem às 8h", "Concluída em 20/12 às 21h30". */
export function completedAtLabel(instant: string, timeZone: string, now: Date = new Date()): string {
  const date = new Date(instant);
  const time = formatHour(date, timeZone);
  const day = localDateIn(date, timeZone);
  const today = localDateIn(now, timeZone);
  if (day === today) return confirmations.completedToday(time);
  if (day === addDays(today, -1)) return confirmations.completedYesterday(time);
  const [, month, dayOfMonth] = day.split('-');
  return confirmations.completedOn(`${dayOfMonth}/${month}`, time);
}

/**
 * What an approval did, in one sentence: "3 confirmadas. 1 já tinha sido confirmada por Ana às 19h02."
 * With the task's title when only that one was approved ("Confirmada: Arrumar a mochila.").
 */
export function approvalResultMessage(summary: BatchApprovalSummary, timeZone: string, title?: string): string {
  const result = confirmations.result;
  const parts: string[] = [];
  const nothingElse = summary.alreadyApproved.length + summary.notFound.length + summary.failed.length === 0;
  if (summary.approved.length === 1 && nothingElse && title) parts.push(result.approvedOne(title));
  else if (summary.approved.length > 0) parts.push(result.approved(summary.approved.length));

  const [already, ...more] = summary.alreadyApproved;
  if (already && more.length === 0) {
    const at = already.approvedAt ? formatHour(new Date(already.approvedAt), timeZone) : null;
    if (at && already.approvedByName) parts.push(result.alreadyBy(already.approvedByName, at));
    else if (at) parts.push(result.alreadyAutomatically(at));
    else parts.push(result.alreadyOne);
  } else if (already) {
    parts.push(result.alreadyMany(summary.alreadyApproved.length));
  }
  if (summary.notFound.length > 0) parts.push(result.notFound(summary.notFound.length));
  if (summary.failed.length > 0) parts.push(result.failed(summary.failed.length));
  return parts.join(' ');
}
