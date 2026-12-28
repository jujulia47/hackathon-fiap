// The crystal statement (B4-7): the balance, the crystals on the way and the ledger's entries, on
// the child's phone ("Meus cristais") and on the guardians' web (the child's profile). The balance
// is the sum of entries that are never edited (credit, redemption, reversal, the family's
// adjustment) and never goes below zero; the crystals on the way are apart, visible and not
// spendable. The database gives the entries; here they become the lines the screens show.
import type { RepositoryResult } from '../errors/repository-errors';
import type { ChildDayChannelStatus, ChildDaySubscription } from '../tasks/occurrence-repository';

export const CRYSTAL_ENTRY_KINDS = ['credit', 'redemption', 'reversal', 'family_adjustment'] as const;
export type CrystalEntryKind = (typeof CRYSTAL_ENTRY_KINDS)[number];

/** Who wrote the entry: a guardian (by name), the child (completed without confirmation, or spent), or the system. */
export interface CrystalAuthor {
  kind: 'guardian' | 'child' | 'system';
  /** The person's name; null for the system. */
  name: string | null;
}

export interface CrystalEntry {
  id: string;
  kind: CrystalEntryKind;
  /** Positive for a credit and the family's adjustment, negative for a redemption and a reversal. */
  amount: number;
  /** ISO instant. */
  createdAt: string;
  occurrenceId: string | null;
  /** The task the entry is about (credit, reversal, the family's adjustment of a correction). */
  taskTitle: string | null;
  /** A redemption's reward ("Escolher o filme"); the adjustment's "ajuste absorvido pela família". */
  reason: string | null;
  reversesId: string | null;
  /** A correction the balance did not cover: the reversal and the family's adjustment point to each other. */
  linkedId: string | null;
  author: CrystalAuthor;
}

export interface CrystalSummary {
  balance: number;
  /** Done and waiting for a guardian's confirmation: visible, not spendable. */
  onTheWay: number;
}

/** Where the next page starts: the last entry read (newest first). */
export interface CrystalCursor {
  createdAt: string;
  id: string;
}

export const CRYSTAL_STATEMENT_PAGE_SIZE = 20;

export interface CrystalStatementQuery {
  childId: string;
  /** null or missing: the newest entries. */
  before?: CrystalCursor | null;
  limit?: number;
}

export interface CrystalStatementPage {
  entries: CrystalEntry[];
  /** null when this page was the last one. */
  next: CrystalCursor | null;
}

export interface CrystalRepository {
  /** not_found for a child the reader may not see (another family's, a sibling for a child). */
  getCrystalSummary(childId: string): RepositoryResult<CrystalSummary>;
  listCrystalStatement(query: CrystalStatementQuery): RepositoryResult<CrystalStatementPage>;
  /**
   * A new entry of the child, or a change of their occurrences (the crystals on the way): the
   * screens read again (ADR-009). Inserts and updates only.
   */
  subscribeToCrystals(
    childId: string,
    onChange: () => void,
    onStatus?: (status: ChildDayChannelStatus) => void,
  ): ChildDaySubscription;
}

/** The next page's cursor: the last entry, when the page came full. */
export function nextCrystalCursor(entries: readonly CrystalEntry[], limit: number): CrystalCursor | null {
  const last = entries[entries.length - 1];
  return entries.length >= limit && last ? { createdAt: last.createdAt, id: last.id } : null;
}

/**
 * One line of the statement:
 * - task: a task's credit ("Preparar a mochila +20");
 * - redemption: a reward of the store ("Escolher o filme −30", block 5);
 * - correction: a reversal and, when the balance did not cover it, the family's adjustment, together
 *   (net is what really left the balance);
 * - adjustment: a family's adjustment of its own (none is written yet outside a correction).
 */
export type CrystalLine =
  | { kind: 'task'; id: string; entry: CrystalEntry }
  | { kind: 'redemption'; id: string; entry: CrystalEntry }
  | { kind: 'correction'; id: string; reversal: CrystalEntry; adjustment: CrystalEntry | null; net: number }
  | { kind: 'adjustment'; id: string; entry: CrystalEntry };

/**
 * The statement's lines, in the entries' order (newest first). A reversal and the family's
 * adjustment linked to it become one line, wherever each one is in the list (a page may split a
 * pair: once both pages are read, they join).
 */
export function groupCrystalStatement(entries: readonly CrystalEntry[]): CrystalLine[] {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const used = new Set<string>();
  const lines: CrystalLine[] = [];
  for (const entry of entries) {
    if (used.has(entry.id)) continue;
    used.add(entry.id);
    const linked = entry.linkedId ? byId.get(entry.linkedId) : undefined;
    if (entry.kind === 'reversal' || (entry.kind === 'family_adjustment' && linked?.kind === 'reversal')) {
      const reversal = entry.kind === 'reversal' ? entry : linked!;
      const adjustment = entry.kind === 'family_adjustment' ? entry : linked?.kind === 'family_adjustment' ? linked : null;
      if (adjustment) used.add(adjustment.id);
      used.add(reversal.id);
      lines.push({ kind: 'correction', id: reversal.id, reversal, adjustment, net: reversal.amount + (adjustment?.amount ?? 0) });
    } else if (entry.kind === 'credit') {
      lines.push({ kind: 'task', id: entry.id, entry });
    } else if (entry.kind === 'redemption') {
      lines.push({ kind: 'redemption', id: entry.id, entry });
    } else {
      lines.push({ kind: 'adjustment', id: entry.id, entry });
    }
  }
  return lines;
}

/** The amount with its sign, never by color alone: "+20", "−10" (the minus sign), "0". */
export function signedCrystals(amount: number): string {
  if (amount > 0) return `+${amount}`;
  if (amount < 0) return `\u2212${Math.abs(amount)}`;
  return '0';
}

/** The amount the line moved: the entry's, or the correction's net. */
export function crystalLineAmount(line: CrystalLine): number {
  return line.kind === 'correction' ? line.net : line.entry.amount;
}

/** The instant of the line (the pair's entries share the transaction's instant). */
export function crystalLineDate(line: CrystalLine): string {
  return line.kind === 'correction' ? line.reversal.createdAt : line.entry.createdAt;
}
