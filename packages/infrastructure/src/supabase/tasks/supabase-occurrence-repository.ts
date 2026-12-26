import {
  ok,
  type BatchApprovalItem,
  type ChildDayChannelStatus,
  type ChildDayRepository,
  type ChildDaySubscription,
  type ConfirmationItem,
  type ConfirmationRepository,
  type HelpRequest,
  type MarkStepInput,
  type Occurrence,
  type OccurrenceActionsRepository,
  type OccurrenceDetail,
  type OccurrenceListItem,
  type OccurrenceLiveRepository,
  type OccurrenceRange,
  type OccurrenceRepository,
  type RepositoryResult,
  type RequestHelpInput,
  type RequestRevisionInput,
} from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { requireFound, runQuery } from '../errors';
import {
  CONFIRMATION_COLUMNS,
  OCCURRENCE_DETAIL_COLUMNS,
  OCCURRENCE_LIST_COLUMNS,
  toBatchApprovalItem,
  toConfirmationItem,
  toHelpRequest,
  toOccurrence,
  toOccurrenceDetail,
  toOccurrenceListItem,
  type BatchApprovalRow,
  type ConfirmationRow,
  type OccurrenceDetailRow,
  type OccurrenceListRow,
  type OccurrenceRow,
} from './occurrence-mappers';

// No crypto.randomUUID: the phone's engine (Hermes) does not have it.
let channelCount = 0;

type ChannelStatusListener = ((status: ChildDayChannelStatus) => void) | undefined;

/** The status of a Supabase channel, as the core names it. */
function reportStatus(onStatus: ChannelStatusListener) {
  return (status: string) => {
    if (status === 'SUBSCRIBED') onStatus?.('subscribed');
    else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') onStatus?.('error');
  };
}

export class SupabaseOccurrenceRepository
  implements
    OccurrenceRepository,
    ChildDayRepository,
    OccurrenceActionsRepository,
    OccurrenceLiveRepository,
    ConfirmationRepository
{
  constructor(private readonly client: DatabaseClient) {}

  async listOccurrences({ childIds, from, to }: OccurrenceRange): RepositoryResult<OccurrenceListItem[]> {
    if (childIds.length === 0) return ok([]);
    return runQuery(
      () =>
        this.client
          .from('occurrences')
          .select(OCCURRENCE_LIST_COLUMNS)
          .in('child_id', childIds)
          .gte('day', from)
          .lte('day', to)
          .order('scheduled_at')
          .overrideTypes<OccurrenceListRow[], { merge: false }>(),
      (rows) => rows.map(toOccurrenceListItem),
    );
  }

  /**
   * One Realtime channel for the child's occurrences and tasks. Each change calls onChange (the
   * screen reads its day again); the RLS of each table decides what reaches this user, the child_id
   * filter only saves traffic. Inserts and updates: nothing in the app deletes these rows.
   */
  subscribeToChildDay(
    childId: string,
    onChange: () => void,
    onStatus?: (status: ChildDayChannelStatus) => void,
  ): ChildDaySubscription {
    const filter = `child_id=eq.${childId}`;
    const channel = this.client
      // A topic per subscription: closing one never closes another (the app reopens it on return).
      .channel(`child-day:${childId}:${++channelCount}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'occurrences', filter }, () => onChange())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter }, () => onChange())
      .subscribe(reportStatus(onStatus));
    return this.closer(channel);
  }

  getOccurrence(occurrenceId: string): RepositoryResult<OccurrenceDetail> {
    return requireFound(
      runQuery(
        () =>
          this.client
            .from('occurrences')
            .select(OCCURRENCE_DETAIL_COLUMNS)
            .eq('id', occurrenceId)
            .maybeSingle()
            .overrideTypes<OccurrenceDetailRow | null, { merge: false }>(),
        (row) => (row ? toOccurrenceDetail(row) : null),
      ),
    );
  }

  startOccurrence(occurrenceId: string): RepositoryResult<Occurrence> {
    return this.act(() => this.client.rpc('start_occurrence', { occurrence_id: occurrenceId }));
  }

  pauseOccurrence(occurrenceId: string): RepositoryResult<Occurrence> {
    return this.act(() => this.client.rpc('pause_occurrence', { occurrence_id: occurrenceId }));
  }

  resumeOccurrence(occurrenceId: string): RepositoryResult<Occurrence> {
    return this.act(() => this.client.rpc('resume_occurrence', { occurrence_id: occurrenceId }));
  }

  completeOccurrence(occurrenceId: string): RepositoryResult<Occurrence> {
    return this.act(() => this.client.rpc('complete_occurrence', { occurrence_id: occurrenceId }));
  }

  adjustOccurrence(occurrenceId: string): RepositoryResult<Occurrence> {
    return this.act(() => this.client.rpc('adjust_occurrence', { occurrence_id: occurrenceId }));
  }

  markStep({ occurrenceId, position, done }: MarkStepInput): RepositoryResult<Occurrence> {
    return this.act(() =>
      this.client.rpc('mark_step', { occurrence_id: occurrenceId, step_position: position, done }),
    );
  }

  requestHelp({ occurrenceId, stepPosition }: RequestHelpInput): RepositoryResult<HelpRequest> {
    return runQuery(
      () =>
        this.client.rpc('request_help', {
          occurrence_id: occurrenceId,
          ...(stepPosition === null ? {} : { step_position: stepPosition }),
        }),
      toHelpRequest,
    );
  }

  /**
   * One channel for an open occurrence: its own changes and those of its help requests. The RLS of
   * each table decides what reaches this user; the filters only save traffic.
   */
  subscribeToOccurrence(
    occurrenceId: string,
    onChange: () => void,
    onStatus?: (status: ChildDayChannelStatus) => void,
  ): ChildDaySubscription {
    const channel = this.client
      .channel(`occurrence:${occurrenceId}:${++channelCount}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'occurrences', filter: `id=eq.${occurrenceId}` }, () =>
        onChange(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'help_requests', filter: `occurrence_id=eq.${occurrenceId}` },
        () => onChange(),
      )
      .subscribe(reportStatus(onStatus));
    return this.closer(channel);
  }

  // The confirmation queue (B4-1) -------------------------------------------------------------

  /** The RLS gives a guardian the family's occurrences; only those awaiting confirmation, oldest first. */
  listAwaitingConfirmation(): RepositoryResult<ConfirmationItem[]> {
    return runQuery(
      () =>
        this.client
          .from('occurrences')
          .select(CONFIRMATION_COLUMNS)
          .eq('status', 'awaiting_confirmation')
          .order('awaiting_confirmation_since')
          .overrideTypes<ConfirmationRow[], { merge: false }>(),
      (rows) => rows.map(toConfirmationItem),
    );
  }

  approveOccurrence(occurrenceId: string): RepositoryResult<Occurrence> {
    return this.act(() => this.client.rpc('approve_occurrence', { occurrence_id: occurrenceId }));
  }

  approveOccurrences(occurrenceIds: string[]): RepositoryResult<BatchApprovalItem[]> {
    return runQuery(
      () => this.client.rpc('approve_occurrences', { occurrence_ids: occurrenceIds }),
      (rows: BatchApprovalRow[]) => rows.map(toBatchApprovalItem),
    );
  }

  requestRevision({ occurrenceId, note }: RequestRevisionInput): RepositoryResult<Occurrence> {
    return this.act(() => this.client.rpc('request_revision', { occurrence_id: occurrenceId, note }));
  }

  /** An action's function returns the occurrence's row (without the computed mark). */
  private act(call: () => PromiseLike<{ data: unknown; error: unknown }>): RepositoryResult<Occurrence> {
    return runQuery(
      call as () => PromiseLike<{ data: OccurrenceRow; error: null } | { data: null; error: unknown }>,
      toOccurrence,
    );
  }

  /** unsubscribe of a channel; calling it twice is harmless. */
  private closer(channel: ReturnType<DatabaseClient['channel']>): ChildDaySubscription {
    let closed = false;
    return {
      unsubscribe: async () => {
        if (closed) return;
        closed = true;
        await this.client.removeChannel(channel);
      },
    };
  }
}
