// snake_case <-> camelCase for invites.
import type { CreatedInvite, Invite } from '@hackathon/core';
import type { Json, Tables } from '../database.types';

/** Every column except code_hash, which nobody reads. */
export const INVITE_COLUMNS =
  'id, invited_name, created_by, created_at, expires_at, accepted_by, accepted_at, canceled_by, canceled_at';

export type InviteRow = Pick<
  Tables<'invites'>,
  'id' | 'invited_name' | 'created_by' | 'created_at' | 'expires_at' | 'accepted_by' | 'accepted_at' | 'canceled_by' | 'canceled_at'
>;

export function toInvite(row: InviteRow): Invite {
  return {
    id: row.id,
    invitedName: row.invited_name,
    createdBy: row.created_by,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    acceptedBy: row.accepted_by,
    acceptedAt: row.accepted_at,
    canceledBy: row.canceled_by,
    canceledAt: row.canceled_at,
  };
}

/** cancel_invite returns the row (without code_hash) as JSON. */
export const inviteFromJson = (json: Json) => toInvite(json as unknown as InviteRow);

export function toCreatedInvite(json: Json): CreatedInvite {
  const { invite_id, code, expires_at } = json as { invite_id: string; code: string; expires_at: string };
  return { inviteId: invite_id, code, expiresAt: expires_at };
}
