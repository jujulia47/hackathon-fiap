import { signedCrystals, type CrystalAuthor, type CrystalEntry, type CrystalLine } from '@hackathon/core';
import type { IconName } from '@/components/icons';
import { dateIn, timeIn } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';

const text = messages.children.crystals;

/** One row of the guardians' statement: what, who, when and the amount with its sign. */
export interface CrystalRowView {
  id: string;
  title: string;
  author: string;
  when: string;
  createdAt: string;
  amount: string;
  /** The amount in words, for screen readers ("menos 25 cristais"). */
  amountLabel: string;
  icon: IconName;
  /** The family's adjustment of a correction: highlighted, with why it exists. */
  absorbed: string | null;
}

function authorOf(entry: CrystalEntry): string {
  const author: CrystalAuthor = entry.author;
  const phrases = entry.kind === 'credit' ? text.authors.credit : text.authors.other;
  if (author.kind === 'system' || !author.name) return phrases.system;
  return phrases[author.kind](author.name);
}

function row(entry: CrystalEntry, title: string, icon: IconName, timeZone: string, absorbed: string | null = null): CrystalRowView {
  return {
    id: entry.id,
    title,
    author: authorOf(entry),
    when: text.dateTime(dateIn(entry.createdAt, timeZone), timeIn(entry.createdAt, timeZone)),
    createdAt: entry.createdAt,
    amount: signedCrystals(entry.amount),
    amountLabel: text.amountLabel(entry.amount),
    icon,
    absorbed,
  };
}

/**
 * The rows of one line: one, or two for a correction the balance did not cover (the reversal, and
 * the family's adjustment right under it, explained). The guardians see every entry as it is.
 */
export function crystalRows(line: CrystalLine, childName: string, timeZone: string): CrystalRowView[] {
  switch (line.kind) {
    case 'task':
      return [row(line.entry, line.entry.taskTitle ?? text.lines.adjustment, 'crystal', timeZone)];
    case 'redemption':
      return [row(line.entry, line.entry.reason ?? text.lines.redemption, 'gift', timeZone)];
    case 'adjustment':
      return [row(line.entry, text.lines.adjustment, 'family', timeZone)];
    case 'correction': {
      const task = line.reversal.taskTitle;
      const rows = [row(line.reversal, task ? text.lines.reversal(task) : text.lines.reversalNoTask, 'undo', timeZone)];
      if (line.adjustment) {
        rows.push(
          row(line.adjustment, text.lines.absorbed, 'family', timeZone, text.absorbedExplanation(childName, line.adjustment.amount)),
        );
      }
      return rows;
    }
  }
}
