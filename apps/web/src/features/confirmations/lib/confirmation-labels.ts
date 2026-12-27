import { addDays, type BatchApprovalSummary, type ConfirmationExit, type ConfirmationItem } from '@hackathon/core';
import { dateIn, todayIn } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';

const text = messages.confirmations;

/** "19h02" ("19h" on the hour), in the time zone, such as the family's. */
export function clockLabel(instant: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(
    new Date(instant),
  );
  const part = (type: 'hour' | 'minute') => Number(parts.find((item) => item.type === type)?.value ?? 0);
  return text.clock(part('hour'), part('minute'));
}

/** "Concluída hoje às 19h02", "Concluída ontem às 8h", "Concluída em 20/12/2026 às 21h30". */
export function completedAtLabel(instant: string, timeZone: string, now: Date = new Date()): string {
  const time = clockLabel(instant, timeZone);
  const day = todayIn(timeZone, new Date(instant));
  const today = todayIn(timeZone, now);
  if (day === today) return text.completedToday(time);
  if (day === addDays(today, -1)) return text.completedYesterday(time);
  return text.completedOn(dateIn(instant, timeZone), time);
}

/**
 * One sentence for what an approval did: "3 confirmadas. 1 já tinha sido confirmada por Ana às 19h02."
 * With the title of the item when only that one was approved now ("Confirmada: Arrumar a mochila.").
 */
export function approvalResultMessage(summary: BatchApprovalSummary, timeZone: string, title?: string): string {
  const parts: string[] = [];
  const nothingElse = summary.alreadyApproved.length + summary.notFound.length + summary.failed.length === 0;
  if (summary.approved.length === 1 && nothingElse && title) parts.push(text.result.approvedOne(title));
  else if (summary.approved.length > 0) parts.push(text.result.approved(summary.approved.length));

  const [already, ...more] = summary.alreadyApproved;
  if (already && more.length === 0) {
    if (already.approvedAt && already.approvedByName) parts.push(text.result.alreadyBy(already.approvedByName, clockLabel(already.approvedAt, timeZone)));
    else if (already.approvedAt) parts.push(text.result.alreadyAutomatically(clockLabel(already.approvedAt, timeZone)));
    else parts.push(text.result.alreadyOne);
  } else if (already) {
    parts.push(text.result.alreadyMany(summary.alreadyApproved.length));
  }
  if (summary.notFound.length > 0) parts.push(text.result.notFound(summary.notFound.length));
  if (summary.failed.length > 0) parts.push(text.result.failed(summary.failed.length));
  return parts.join(' ');
}

export interface QueueExitNames {
  childName: (childId: string) => string;
  /** null when the guardian is not in the members list (left the family). */
  guardianName: (profileId: string) => string | null;
}

/**
 * Why items left the queue while the page was open, for the Toast: one sentence per item ("Bruno
 * confirmou Arrumar a mochila."), and a count from three items on.
 */
export function queueExitMessage(
  exits: readonly { item: ConfirmationItem; exit: ConfirmationExit }[],
  { childName, guardianName }: QueueExitNames,
): string {
  const left = text.left;
  if (exits.length > 2) return left.many(exits.length);
  return exits
    .map(({ item, exit }) => {
      const title = item.task.title;
      switch (exit.reason) {
        case 'approved_by_guardian': {
          const name = guardianName(exit.guardianId);
          return name ? left.approvedBy(name, title) : left.approvedBySomeone(title);
        }
        case 'approved_by_me':
          return left.approvedByMe(title);
        case 'auto_approved':
          return left.autoApproved(title);
        case 'revision_requested':
          return left.revisionRequested(title, childName(item.childId));
        case 'canceled':
          return left.canceled(title);
        case 'gone':
          return left.gone(title);
      }
    })
    .join(' ');
}
