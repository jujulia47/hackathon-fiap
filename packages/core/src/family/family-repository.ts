// Port for the family: the signed-in user's context, the family, its members and the children.
// The infrastructure package implements it with Supabase. Every method resolves to a Result.
import type { RepositoryResult } from '../errors/repository-errors';
import type { AvatarColor } from '../profiles/avatar-colors';
import type { LocalDate } from '../tasks/local-date';
import type { ChildMode } from '../tasks/occurrence-status';

export type ProfileKind = 'guardian' | 'child';

export interface Family {
  id: string;
  name: string;
  /** IANA name, such as America/Sao_Paulo. */
  timezone: string;
}

export interface ContextProfile {
  id: string;
  kind: ProfileKind;
  displayName: string;
  avatarColor: AvatarColor;
}

/** Who is signed in. Null (no profile yet) sends the user to the first access. */
export interface MyContext {
  profile: ContextProfile;
  family: Family;
  /** The child's mode; null for a guardian. */
  mode: ChildMode | null;
}

export interface GuardianMember {
  kind: 'guardian';
  id: string;
  displayName: string;
  avatarColor: AvatarColor;
}

export interface ChildMember {
  kind: 'child';
  id: string;
  displayName: string;
  avatarColor: AvatarColor;
  mode: ChildMode;
  /** First day of the birth month. */
  birthMonth: LocalDate;
  autoReleaseConfirmation: boolean;
  /** Whether the child's phone is paired (the profile has a user). */
  paired: boolean;
}

export type FamilyMember = GuardianMember | ChildMember;

export interface CreateFamilyInput {
  familyName: string;
  displayName: string;
  avatarColor: AvatarColor;
  /** Defaults to America/Sao_Paulo in the database. */
  timezone?: string;
}

export interface UpdateFamilyInput {
  name: string;
  timezone: string;
}

export interface UpdateMyProfileInput {
  displayName: string;
  avatarColor: AvatarColor;
}

export interface AddChildInput {
  displayName: string;
  /** Any day of the month; the database keeps the first day. */
  birthMonth: LocalDate;
  mode: ChildMode;
  avatarColor: AvatarColor;
}

export interface UpdateChildInput {
  childId: string;
  displayName: string;
  birthMonth: LocalDate;
  avatarColor: AvatarColor;
  autoReleaseConfirmation: boolean;
}

export interface FamilyRepository {
  /** Null when the user has no profile yet. */
  getMyContext(): RepositoryResult<MyContext | null>;
  /** First access: the family and its first guardian. invalid_transition if the user has a profile. */
  createFamily(input: CreateFamilyInput): RepositoryResult<MyContext>;
  updateFamily(input: UpdateFamilyInput): RepositoryResult<Family>;
  updateMyProfile(input: UpdateMyProfileInput): RepositoryResult<GuardianMember>;
  /** Guardians first, then children, each group in the order they joined. */
  listMembers(): RepositoryResult<FamilyMember[]>;
  addChild(input: AddChildInput): RepositoryResult<ChildMember>;
  /** The mode does not change here (block 7). */
  updateChild(input: UpdateChildInput): RepositoryResult<ChildMember>;
}
