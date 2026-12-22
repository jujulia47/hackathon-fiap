import type { Invite } from './invite-repository';

export type InviteStatus = 'active' | 'accepted' | 'canceled' | 'expired';

/** Where an invite stands at a given moment. Accepted and canceled win over expired. */
export function inviteStatus(invite: Pick<Invite, 'acceptedAt' | 'canceledAt' | 'expiresAt'>, now: Date): InviteStatus {
  if (invite.acceptedAt) return 'accepted';
  if (invite.canceledAt) return 'canceled';
  return Date.parse(invite.expiresAt) > now.getTime() ? 'active' : 'expired';
}
