import type { AcceptInviteInput, InviteRepository } from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { requireFound, runQuery } from '../errors';
import { toMyContext } from '../family/family-mappers';
import { INVITE_COLUMNS, inviteFromJson, toCreatedInvite, toInvite } from './invite-mappers';

export class SupabaseInviteRepository implements InviteRepository {
  constructor(private readonly client: DatabaseClient) {}

  createInvite(invitedName: string) {
    return runQuery(() => this.client.rpc('create_invite', { invited_name: invitedName }), toCreatedInvite);
  }

  cancelInvite(inviteId: string) {
    return runQuery(() => this.client.rpc('cancel_invite', { invite_id: inviteId }), inviteFromJson);
  }

  /** invalid_code arrives as an HTTP 400 with the rule error body; the translator handles it. */
  acceptInvite({ code, displayName, avatarColor }: AcceptInviteInput) {
    return requireFound(
      runQuery(
        () => this.client.rpc('accept_invite', { code, display_name: displayName, avatar_color: avatarColor }),
        toMyContext,
      ),
    );
  }

  listInvites() {
    return runQuery(
      () => this.client.from('invites').select(INVITE_COLUMNS).order('created_at', { ascending: false }),
      (rows) => rows.map(toInvite),
    );
  }
}
