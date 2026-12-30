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
import type { Json, Tables } from '../database.types';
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
  type HelpRequestRow,
  type OccurrenceDetailRow,
  type OccurrenceListRow,
  type OccurrenceRow,
} from './occurrence-mappers';

/** The child's own actions: the functions act_as_child runs as the child (ADR-019). */
export type ChildAction =
  | 'start_occurrence'
  | 'pause_occurrence'
  | 'resume_occurrence'
  | 'complete_occurrence'
  | 'adjust_occurrence'
  | 'postpone_occurrence'
  | 'mark_step'
  | 'request_help'
  | 'choose_option'
  | 'set_order'
  | 'finish_focus';

export interface OccurrenceRepositoryOptions {
  /**
   * "Usar como [filho]" on a guardian's phone (ADR-019): the child the actions are done as, read on
   * every action (null: the session's own user, as always). Reads need nothing: the guardian's RLS
   * already reads the family's children.
   */
  actingChildId?: () => string | null;
}

type ChoiceDayRpcAnswer = { data: Tables<'choice_group_days'>; error: null } | { data: null; error: unknown };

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
  constructor(
    private readonly client: DatabaseClient,
    private readonly options: OccurrenceRepositoryOptions = {},
  ) {}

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
    return this.act(() => this.childRpc('start_occurrence', { occurrence_id: occurrenceId }));
  }

  /** The child within the limit by mode, a guardian without one; today only (B4-5). */
  postponeOccurrence({ occurrenceId, newTime }: PostponeOccurrenceInput): RepositoryResult<Occurrence> {
    return this.act(() => this.childRpc('postpone_occurrence', { occurrence_id: occurrenceId, new_time: newTime }));
  }

  pauseOccurrence(occurrenceId: string): RepositoryResult<Occurrence> {
    return this.act(() => this.childRpc('pause_occurrence', { occurrence_id: occurrenceId }));
  }

  resumeOccurrence(occurrenceId: string): RepositoryResult<Occurrence> {
    return this.act(() => this.childRpc('resume_occurrence', { occurrence_id: occurrenceId }));
  }

  completeOccurrence(occurrenceId: string): RepositoryResult<Occurrence> {
    return this.act(() => this.childRpc('complete_occurrence', { occurrence_id: occurrenceId }));
  }

  adjustOccurrence(occurrenceId: string): RepositoryResult<Occurrence> {
    return this.act(() => this.childRpc('adjust_occurrence', { occurrence_id: occurrenceId }));
  }

  markStep({ occurrenceId, position, done }: MarkStepInput): RepositoryResult<Occurrence> {
    return this.act(() =>
      this.childRpc('mark_step', { occurrence_id: occurrenceId, step_position: position, done }),
    );
  }

  requestHelp({ occurrenceId, stepPosition }: RequestHelpInput): RepositoryResult<HelpRequest> {
    return runQuery(
      () =>
        this.childRpc('request_help', {
          occurrence_id: occurrenceId,
          ...(stepPosition === null ? {} : { step_position: stepPosition }),
        }) as PromiseLike<{ data: HelpRequestRow; error: null } | { data: null; error: unknown }>,
      toHelpRequest,
    );
  }

  finishFocus(occurrenceId: string): RepositoryResult<boolean> {
    return runQuery(
      () => this.childRpc('finish_focus', { occurrence_id: occurrenceId }) as PromiseLike<{ data: boolean; error: null } | { data: null; error: unknown }>,
      (earned) => earned,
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
    return runQuery(() => this.childRpc('choose_option', { group_day_id: choiceDayId, occurrence_id: occurrenceId }) as PromiseLike<ChoiceDayRpcAnswer>, toChoiceDayState);
  }

  setOrder({ choiceDayId, occurrenceIds }: SetOrderInput): RepositoryResult<ChoiceDayState> {
    return runQuery(() => this.childRpc('set_order', { group_day_id: choiceDayId, occurrence_ids: occurrenceIds }) as PromiseLike<ChoiceDayRpcAnswer>, toChoiceDayState);
  }

  /**
   * One of the child's own actions. With a child to act as ("Usar como", ADR-019), the guardian's
   * session calls act_as_child, which runs the same function as that child; otherwise the function
   * itself, with the session's own user.
   */
  private childRpc(action: ChildAction, args: Record<string, Json | undefined>): PromiseLike<{ data: unknown; error: unknown }> {
    const childId = this.options.actingChildId?.() ?? null;
    if (childId === null) {
      return (this.client.rpc as (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>)(action, args);
    }
    return this.client.rpc('act_as_child', { child_id: childId, action, args });
  }

  /** An action's function returns the occurrence's row (without the computed mark). */
  private act(call: () => PromiseLike<{ data: unknown; error: unknown }>): RepositoryResult<Occurrence> {
    return runQuery(
      call as () => PromiseLike<{ data: OccurrenceRow; error: null } | { data: null; error: unknown }>,
      toOccurrence,
    );
  }
}
