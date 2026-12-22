// Port for guardian invites. The infrastructure package implements it with Supabase.
import type { RepositoryResult } from '../errors/repository-errors';
import type { MyContext } from '../family/family-repository';
import type { AvatarColor } from '../profiles/avatar-colors';

export interface Invite {
  id: string;
  invitedName: string;
  createdBy: string;
  /** ISO date-times. */
  createdAt: string;
  expiresAt: string;
  acceptedBy: string | null;
  acceptedAt: string | null;
  canceledBy: string | null;
  canceledAt: string | null;
}

/** The code exists only in this answer: the database keeps its hash. */
export interface CreatedInvite {
  inviteId: string;
  /** XXXX-XXXX. */
  code: string;
  expiresAt: string;
}

export interface AcceptInviteInput {
  /** Case, hyphen and spaces do not matter. */
  code: string;
  displayName: string;
  avatarColor: AvatarColor;
}

export interface InviteRepository {
  /** invalid_transition with the maximum of active invites. */
  createInvite(invitedName: string): RepositoryResult<CreatedInvite>;
  cancelInvite(inviteId: string): RepositoryResult<Invite>;
  /**
   * Joins the family of the invite. invalid_code for a wrong, expired, canceled or used code;
   * too_many_attempts (detail: TooManyAttemptsDetail) after too many failures.
   */
  acceptInvite(input: AcceptInviteInput): RepositoryResult<MyContext>;
  /** The family's invites, newest first. */
  listInvites(): RepositoryResult<Invite[]>;
}
