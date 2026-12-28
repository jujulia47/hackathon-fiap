// "Usar como [filho]" on a guardian's phone (B4-8, ADR-019): the child's area opens on the guardian's
// session; what the child does is hers in the database (act_as_child), and leaving asks for the
// guardian's biometrics or password. These are the rules the phone follows around it.
import type { ChildMember, FamilyMember, MyContext } from '../family/family-repository';

/** How the guardian proves it is them to leave the child's mode. */
export type ChildModeExit = 'biometrics' | 'password';

export interface BiometricsState {
  /** The phone has a fingerprint or face sensor. */
  hardware: boolean;
  /** Someone registered a fingerprint or face on the phone. */
  enrolled: boolean;
}

/**
 * The ways out, in the order offered: the biometrics first when the phone has them registered, the
 * password always. Without registered biometrics, only the password (never the phone's PIN, which a
 * child may know).
 */
export function childModeExits(biometrics: BiometricsState): ChildModeExit[] {
  return biometrics.hardware && biometrics.enrolled ? ['biometrics', 'password'] : ['password'];
}

/**
 * The child's area reads its "who am I" from a context: on the guardian's phone it is the child's,
 * built from the family's member list, in the guardian's family.
 */
export function childModeContext(guardian: MyContext, child: ChildMember): MyContext {
  return {
    profile: { id: child.id, kind: 'child', displayName: child.displayName, avatarColor: child.avatarColor },
    family: guardian.family,
    mode: child.mode,
  };
}

/** The children a guardian can use the phone as: every child of the family, by name. */
export function childrenToActAs(members: readonly FamilyMember[]): ChildMember[] {
  return members
    .filter((member): member is ChildMember => member.kind === 'child')
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'pt-BR'));
}

