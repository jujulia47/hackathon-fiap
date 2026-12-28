import {
  CRYSTAL_STATEMENT_PAGE_SIZE,
  nextCrystalCursor,
  type ChildDayChannelStatus,
  type ChildDaySubscription,
  type CrystalEntry,
  type CrystalEntryKind,
  type CrystalRepository,
  type CrystalStatementPage,
  type CrystalStatementQuery,
  type CrystalSummary,
  type RepositoryResult,
} from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { runQuery } from '../errors';
import { channelTopic, onRowChanges, openAuthorizedChannel } from '../realtime';

interface StatementRow {
  id: string;
  kind: CrystalEntryKind;
  amount: number;
  created_at: string;
  occurrence_id: string | null;
  task_title: string | null;
  reason: string | null;
  reverses_id: string | null;
  linked_id: string | null;
  author_kind: 'guardian' | 'child' | 'system';
  author_name: string | null;
}

function toCrystalEntry(row: StatementRow): CrystalEntry {
  return {
    id: row.id,
    kind: row.kind,
    amount: row.amount,
    createdAt: row.created_at,
    occurrenceId: row.occurrence_id,
    taskTitle: row.task_title,
    reason: row.reason,
    reversesId: row.reverses_id,
    linkedId: row.linked_id,
    author: { kind: row.author_kind, name: row.author_kind === 'system' ? null : row.author_name },
  };
}

/**
 * The crystals (B4-7): crystal_summary and list_crystal_statement decide who reads which child
 * (not_found otherwise), so the phone and the web call the same functions. The channel listens to
 * the child's ledger entries (inserts: the table takes nothing else) and occurrences (the crystals
 * on the way change with their status); the RLS of each table decides what reaches this user.
 */
export class SupabaseCrystalRepository implements CrystalRepository {
  constructor(private readonly client: DatabaseClient) {}

  getCrystalSummary(childId: string): RepositoryResult<CrystalSummary> {
    return runQuery(
      () => this.client.rpc('crystal_summary', { child_id: childId }),
      (rows) => {
        const row = rows[0];
        return { balance: row?.balance ?? 0, onTheWay: row?.on_the_way ?? 0 };
      },
    );
  }

  listCrystalStatement({ childId, before = null, limit = CRYSTAL_STATEMENT_PAGE_SIZE }: CrystalStatementQuery): RepositoryResult<CrystalStatementPage> {
    return runQuery(
      () =>
        this.client.rpc('list_crystal_statement', {
          child_id: childId,
          max_count: limit,
          ...(before ? { before_created_at: before.createdAt, before_id: before.id } : {}),
        }),
      // The generated types say the columns are never null; the left joins make them so.
      (rows) => {
        const entries = (rows as unknown as StatementRow[]).map(toCrystalEntry);
        return { entries, next: nextCrystalCursor(entries, limit) };
      },
    );
  }

  subscribeToCrystals(
    childId: string,
    onChange: () => void,
    onStatus?: (status: ChildDayChannelStatus) => void,
  ): ChildDaySubscription {
    const filter = `child_id=eq.${childId}`;
    return openAuthorizedChannel(
      this.client,
      channelTopic(`crystals:${childId}`),
      (channel) => onRowChanges(onRowChanges(channel, 'ledger_entries', filter, onChange), 'occurrences', filter, onChange),
      onStatus,
    );
  }
}
