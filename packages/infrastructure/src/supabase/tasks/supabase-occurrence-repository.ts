import {
  ok,
  type ChildDayChannelStatus,
  type ChildDayRepository,
  type ChildDaySubscription,
  type OccurrenceListItem,
  type OccurrenceRange,
  type OccurrenceRepository,
  type RepositoryResult,
} from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { runQuery } from '../errors';
import { OCCURRENCE_LIST_COLUMNS, toOccurrenceListItem, type OccurrenceListRow } from './occurrence-mappers';

// No crypto.randomUUID: the phone's engine (Hermes) does not have it.
let channelCount = 0;

export class SupabaseOccurrenceRepository implements OccurrenceRepository, ChildDayRepository {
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
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') onStatus?.('subscribed');
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') onStatus?.('error');
      });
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
