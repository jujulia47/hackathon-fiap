import { addDays, crystalLineAmount, crystalLineDate, signedCrystals, type CrystalLine } from '@hackathon/core';

import type { IconName } from '@/components/icons';
import { formatHour, localDateIn } from '@/lib/time/family-time';
import { messages } from '@/messages/pt-BR';

const text = messages.crystals;

/** What one line of "Meus cristais" says, in the child's words; the sign and the icon, never color alone. */
export interface CrystalLineText {
  title: string;
  /** The task of a correction; what the family covered. */
  detail: string | null;
  amount: string;
  when: string;
  icon: IconName;
  /** The whole line, for TalkBack: "Preparar a mochila, mais 20 cristais, hoje, 19h". */
  label: string;
}

function whenOf(iso: string, now: Date, timeZone: string): string {
  const date = new Date(iso);
  const day = localDateIn(date, timeZone);
  const today = localDateIn(now, timeZone);
  const hour = formatHour(date, timeZone);
  if (day === today) return text.when.today(hour);
  if (day === addDays(today, -1)) return text.when.yesterday(hour);
  const [, month, dayOfMonth] = day.split('-');
  return text.when.other(`${dayOfMonth}/${month}`, hour);
}

export function crystalLineText(line: CrystalLine, now: Date, timeZone: string): CrystalLineText {
  const amount = crystalLineAmount(line);
  let title: string;
  let detail: string | null = null;
  let icon: IconName;
  switch (line.kind) {
    case 'task':
      title = line.entry.taskTitle ?? text.lines.adjustment;
      icon = 'crystal';
      break;
    case 'redemption':
      title = line.entry.reason ?? text.lines.redemption;
      icon = 'gift';
      break;
    case 'correction':
      title = text.lines.correction;
      detail = [line.reversal.taskTitle, line.adjustment ? text.familyCovered(line.adjustment.amount) : null].filter(Boolean).join('. ') || null;
      icon = 'undo';
      break;
    case 'adjustment':
      title = text.lines.adjustment;
      icon = 'family';
      break;
  }
  const when = whenOf(crystalLineDate(line), now, timeZone);
  return {
    title,
    detail,
    amount: signedCrystals(amount),
    when,
    icon,
    label: [title, text.amountLabel(amount), detail, when].filter(Boolean).join(', '),
  };
}
