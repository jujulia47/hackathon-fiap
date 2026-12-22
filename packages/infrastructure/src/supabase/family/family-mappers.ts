// snake_case <-> camelCase for the family, its members and the user's context: the only place
// that knows these column names.
import type {
  AvatarColor,
  ChildMember,
  ChildMode,
  Family,
  FamilyMember,
  GuardianMember,
  MyContext,
  ProfileKind,
} from '@hackathon/core';
import type { Json, Tables } from '../database.types';

/** What get_my_context, create_family and accept_invite return. */
interface ContextJson {
  profile: { id: string; kind: ProfileKind; display_name: string; avatar_color: string };
  family: { id: string; name: string; timezone: string };
  mode: ChildMode | null;
}

// The database only accepts the palette (a check on profiles.avatar_color).
const avatarColor = (value: string) => value as AvatarColor;

export function toMyContext(json: Json): MyContext | null {
  if (json === null) return null;
  const { profile, family, mode } = json as unknown as ContextJson;
  return {
    profile: {
      id: profile.id,
      kind: profile.kind,
      displayName: profile.display_name,
      avatarColor: avatarColor(profile.avatar_color),
    },
    family: toFamily(family),
    mode,
  };
}

export function toFamily(row: Pick<Tables<'families'>, 'id' | 'name' | 'timezone'>): Family {
  return { id: row.id, name: row.name, timezone: row.timezone };
}

export function toGuardianMember(row: Pick<Tables<'profiles'>, 'id' | 'display_name' | 'avatar_color'>): GuardianMember {
  return { kind: 'guardian', id: row.id, displayName: row.display_name, avatarColor: avatarColor(row.avatar_color) };
}

/** The columns listMembers reads: the profile and, for a child, its details (never the PIN). */
export const MEMBER_COLUMNS =
  'id, kind, display_name, avatar_color, user_id, created_at, child_details(mode, birth_month, auto_release_confirmation)';

export interface MemberRow {
  id: string;
  kind: ProfileKind;
  display_name: string;
  avatar_color: string;
  user_id: string | null;
  created_at: string;
  child_details: Pick<Tables<'child_details'>, 'mode' | 'birth_month' | 'auto_release_confirmation'> | null;
}

export function toFamilyMember(row: MemberRow): FamilyMember {
  if (row.kind === 'guardian' || !row.child_details) return toGuardianMember(row);
  return toChildMember(row, row.child_details);
}

export function toChildMember(
  row: Pick<MemberRow, 'id' | 'display_name' | 'avatar_color' | 'user_id'>,
  details: NonNullable<MemberRow['child_details']>,
): ChildMember {
  return {
    kind: 'child',
    id: row.id,
    displayName: row.display_name,
    avatarColor: avatarColor(row.avatar_color),
    mode: details.mode,
    birthMonth: details.birth_month,
    autoReleaseConfirmation: details.auto_release_confirmation,
    paired: row.user_id !== null,
  };
}

/** Guardians first, then children; each group in the order they joined. */
export function sortMembers(rows: MemberRow[]): MemberRow[] {
  return [...rows].sort((a, b) =>
    a.kind === b.kind ? a.created_at.localeCompare(b.created_at) : a.kind === 'guardian' ? -1 : 1,
  );
}
