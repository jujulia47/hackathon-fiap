import { ok, type OccurrenceListItem, type OccurrenceRange, type OccurrenceRepository, type RepositoryResult } from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { runQuery } from '../errors';
import { OCCURRENCE_LIST_COLUMNS, toOccurrenceListItem, type OccurrenceListRow } from './occurrence-mappers';

export class SupabaseOccurrenceRepository implements OccurrenceRepository {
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
}
