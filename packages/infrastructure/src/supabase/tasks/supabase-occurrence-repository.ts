import { ok, type OccurrenceRange, type OccurrenceRepository, type RepositoryResult, type Occurrence } from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { runQuery } from '../errors';
import { toOccurrence } from './occurrence-mappers';

export class SupabaseOccurrenceRepository implements OccurrenceRepository {
  constructor(private readonly client: DatabaseClient) {}

  async listOccurrences({ childIds, from, to }: OccurrenceRange): RepositoryResult<Occurrence[]> {
    if (childIds.length === 0) return ok([]);
    return runQuery(
      () =>
        this.client
          .from('occurrences')
          .select('*')
          .in('child_id', childIds)
          .gte('day', from)
          .lte('day', to)
          .order('scheduled_at'),
      (rows) => rows.map(toOccurrence),
    );
  }
}
