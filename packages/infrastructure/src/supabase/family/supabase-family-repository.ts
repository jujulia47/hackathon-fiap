import type {
  AddChildInput,
  ChildMember,
  CreateFamilyInput,
  FamilyRepository,
  RepositoryResult,
  UpdateChildInput,
  UpdateFamilyInput,
  UpdateMyProfileInput,
} from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { requireFound, runQuery } from '../errors';
import {
  MEMBER_COLUMNS,
  sortMembers,
  toChildMember,
  toFamily,
  toFamilyMember,
  toGuardianMember,
  toMyContext,
  type MemberRow,
} from './family-mappers';

export class SupabaseFamilyRepository implements FamilyRepository {
  constructor(private readonly client: DatabaseClient) {}

  getMyContext() {
    return runQuery(() => this.client.rpc('get_my_context'), toMyContext);
  }

  async createFamily({ familyName, displayName, avatarColor, timezone }: CreateFamilyInput) {
    return requireFound(
      runQuery(
        () =>
          this.client.rpc('create_family', {
            family_name: familyName,
            display_name: displayName,
            avatar_color: avatarColor,
            ...(timezone === undefined ? {} : { timezone }),
          }),
        toMyContext,
      ),
    );
  }

  updateFamily({ name, timezone }: UpdateFamilyInput) {
    return runQuery(() => this.client.rpc('update_family', { name, timezone }), toFamily);
  }

  updateMyProfile({ displayName, avatarColor }: UpdateMyProfileInput) {
    return runQuery(
      () => this.client.rpc('update_my_profile', { display_name: displayName, avatar_color: avatarColor }),
      toGuardianMember,
    );
  }

  listMembers() {
    return runQuery(
      () => this.client.from('profiles').select(MEMBER_COLUMNS).overrideTypes<MemberRow[], { merge: false }>(),
      (rows) => sortMembers(rows).map(toFamilyMember),
    );
  }

  async addChild({ displayName, birthMonth, mode, avatarColor }: AddChildInput) {
    const added = await runQuery(
      () =>
        this.client.rpc('add_child', {
          display_name: displayName,
          birth_month: birthMonth,
          mode,
          avatar_color: avatarColor,
        }),
      (profile) => profile.id,
    );
    return added.ok ? this.getChild(added.value) : added;
  }

  async updateChild({ childId, displayName, birthMonth, avatarColor, autoReleaseConfirmation }: UpdateChildInput) {
    const updated = await runQuery(
      () =>
        this.client.rpc('update_child', {
          child_id: childId,
          display_name: displayName,
          birth_month: birthMonth,
          avatar_color: avatarColor,
          auto_release_confirmation: autoReleaseConfirmation,
        }),
      (profile) => profile.id,
    );
    return updated.ok ? this.getChild(updated.value) : updated;
  }

  /** The functions return the profile row; the member also needs its details. */
  private getChild(childId: string): RepositoryResult<ChildMember> {
    return requireFound(
      runQuery(
        () =>
          this.client
            .from('profiles')
            .select(MEMBER_COLUMNS)
            .eq('id', childId)
            .maybeSingle()
            .overrideTypes<MemberRow | null, { merge: false }>(),
        (row) => (row?.child_details ? toChildMember(row, row.child_details) : null),
      ),
    );
  }
}
