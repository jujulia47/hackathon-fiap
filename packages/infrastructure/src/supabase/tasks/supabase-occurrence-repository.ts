import {
  ok,
  type BatchApprovalItem,
  type ChoiceDay,
  type ChoiceDayRepository,
  type ChoiceDayState,
  type ChooseOptionInput,
  type SetOrderInput,
  type ChildDayChannelStatus,
  type ChildDayRepository,
  type ChildDaySubscription,
  type ConfirmationItem,
  type ConfirmationOutcome,
  type ConfirmationRepository,
  type CorrectionOutcome,
  type CorrectionPreview,
  type CorrectionRepository,
  type CorrectOccurrenceInput,
  type HelpRequest,
  type MarkStepInput,
  type Occurrence,
  type OccurrenceActionsRepository,
  type OccurrenceDetail,
  type OccurrenceListItem,
  type OccurrenceLiveRepository,
  type OccurrenceRange,
  type OccurrenceRepository,
  type PostponeOccurrenceInput,
  type PostponeRepository,
  type RepositoryResult,
  type RequestHelpInput,
  type RequestRevisionInput,
} from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { requireFound, runQuery } from '../errors';
import { channelTopic, onRowChanges, openAuthorizedChannel } from '../realtime';
import { CHOICE_DAY_COLUMNS, toChoiceDay, toChoiceDayState, type ChoiceDayRow } from './choice-group-mappers';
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

export class SupabaseOccurrenceRepository
  implements
    OccurrenceRepository,
    ChildDayRepository,
    OccurrenceActionsRepository,
    OccurrenceLiveRepository,
    ConfirmationRepository,
    CorrectionRepository,
    ChoiceDayRepository,
    PostponeRepository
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
   * filter only saves traffic. Inserts and updates only (onRowChanges): a delete would reach every
   * subscriber of any family, and nothing in the app deletes these rows.
   */
  subscribeToChildDay(
    childId: string,
    onChange: () => void,
    onStatus?: (status: ChildDayChannelStatus) => void,
  ): ChildDaySubscription {
    const filter = `child_id=eq.${childId}`;
    return openAuthorizedChannel(
      this.client,
      channelTopic(`child-day:${childId}`),
      (channel) =>
        onRowChanges(
          onRowChanges(onRowChanges(channel, 'occurrences', filter, onChange), 'tasks', filter, onChange),
          'choice_group_days',
          filter,
          onChange,
        ),
      onStatus,
    );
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

  /** The child within the limit by mode, a guardian without one; today only (B4-5). */
  postponeOccurrence({ occurrenceId, newTime }: PostponeOccurrenceInput): RepositoryResult<Occurrence> {
    return this.act(() => this.client.rpc('postpone_occurrence', { occurrence_id: occurrenceId, new_time: newTime }));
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
    return openAuthorizedChannel(
      this.client,
      channelTopic(`occurrence:${occurrenceId}`),
      (channel) =>
        onRowChanges(
          onRowChanges(channel, 'occurrences', `id=eq.${occurrenceId}`, onChange),
          'help_requests',
          `occurrence_id=eq.${occurrenceId}`,
          onChange,
        ),
      onStatus,
    );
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

  /** Where these occurrences stand now (B4-2: why an item left the live queue). */
  async listConfirmationOutcomes(occurrenceIds: string[]): RepositoryResult<ConfirmationOutcome[]> {
    if (occurrenceIds.length === 0) return ok([]);
    return runQuery(
      () => this.client.from('occurrences').select('id, status, approved_by').in('id', occurrenceIds),
      (rows) => rows.map((row) => ({ occurrenceId: row.id, status: row.status, approvedBy: row.approved_by })),
    );
  }

  // Correcting an approval (B4-3) ---------------------------------------------------------------

  /** correction_preview answers one row: the credit to reverse and the child's balance. */
  getCorrectionPreview(occurrenceId: string): RepositoryResult<CorrectionPreview> {
    return runQuery(
      () => this.client.rpc('correction_preview', { occurrence_id: occurrenceId }),
      (rows) => ({ credit: rows[0]?.credit ?? 0, balance: rows[0]?.balance ?? 0 }),
    );
  }

  /** correct_occurrence answers { occurrence, reversed, absorbed }. */
  correctOccurrence({ occurrenceId, note }: CorrectOccurrenceInput): RepositoryResult<CorrectionOutcome> {
    return runQuery(
      () => this.client.rpc('correct_occurrence', { occurrence_id: occurrenceId, reason: note }),
      (data) => {
        const { occurrence, reversed, absorbed } = data as { occurrence: OccurrenceRow; reversed: number; absorbed: number };
        return { occurrence: toOccurrence(occurrence), reversed, absorbed };
      },
    );
  }

  async listChoiceDays({ childIds, from, to }: OccurrenceRange): RepositoryResult<ChoiceDay[]> {
    if (childIds.length === 0) return ok([]);
    return runQuery(
      () =>
        this.client
          .from('choice_group_days')
          .select(CHOICE_DAY_COLUMNS)
          .in('child_id', childIds)
          .gte('day', from)
          .lte('day', to)
          .overrideTypes<ChoiceDayRow[], { merge: false }>(),
      (rows) => rows.map(toChoiceDay),
    );
  }

  chooseOption({ choiceDayId, occurrenceId }: ChooseOptionInput): RepositoryResult<ChoiceDayState> {
    return runQuery(() => this.client.rpc('choose_option', { group_day_id: choiceDayId, occurrence_id: occurrenceId }), toChoiceDayState);
  }

  setOrder({ choiceDayId, occurrenceIds }: SetOrderInput): RepositoryResult<ChoiceDayState> {
    return runQuery(() => this.client.rpc('set_order', { group_day_id: choiceDayId, occurrence_ids: occurrenceIds }), toChoiceDayState);
  }

  /** An action's function returns the occurrence's row (without the computed mark). */
  private act(call: () => PromiseLike<{ data: unknown; error: unknown }>): RepositoryResult<Occurrence> {
    return runQuery(
      call as () => PromiseLike<{ data: OccurrenceRow; error: null } | { data: null; error: unknown }>,
      toOccurrence,
    );
  }
}
