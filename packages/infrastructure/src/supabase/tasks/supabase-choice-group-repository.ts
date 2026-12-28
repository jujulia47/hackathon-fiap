import type { ChoiceGroupFilter, ChoiceGroupRepository, SaveChoiceGroupInput } from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { runQuery } from '../errors';
import {
  CHOICE_GROUP_COLUMNS,
  fromChoiceGroupRow,
  toChoiceGroup,
  toSaveChoiceGroupJson,
  type ChoiceGroupRow,
  type ChoiceGroupSnapshot,
} from './choice-group-mappers';

/** The guardians' side of the choice groups (B4-4): list, save and remove, each a function in the database. */
export class SupabaseChoiceGroupRepository implements ChoiceGroupRepository {
  constructor(private readonly client: DatabaseClient) {}

  listChoiceGroups({ childId, statuses }: ChoiceGroupFilter = {}) {
    return runQuery(
      () => {
        let query = this.client.from('choice_groups').select(CHOICE_GROUP_COLUMNS);
        if (childId) query = query.eq('child_id', childId);
        if (statuses) query = query.in('status', statuses);
        return query.order('time_of_day').order('title').overrideTypes<ChoiceGroupRow[], { merge: false }>();
      },
      (rows) => rows.map(fromChoiceGroupRow),
    );
  }

  saveChoiceGroup(input: SaveChoiceGroupInput, expectedVersion?: number) {
    return runQuery(
      () =>
        this.client.rpc('save_choice_group', {
          choice_group: toSaveChoiceGroupJson(input),
          ...(expectedVersion === undefined ? {} : { expected_version: expectedVersion }),
        }),
      (snapshot) => toChoiceGroup(snapshot as unknown as ChoiceGroupSnapshot),
    );
  }

  removeChoiceGroup(groupId: string, expectedVersion: number) {
    return runQuery(
      () => this.client.rpc('remove_choice_group', { group_id: groupId, expected_version: expectedVersion }),
      (snapshot) => toChoiceGroup(snapshot as unknown as ChoiceGroupSnapshot),
    );
  }
}
