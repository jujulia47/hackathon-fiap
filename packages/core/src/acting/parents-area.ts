// "Área dos pais" on the child's paired phone (B5-0, ADR-019): a guardian of the child's family
// signs in for a while, beside the child's session, which never changes. These are the rules the
// phone follows around it: who may enter, and when the guardian's session ends by itself.
import type { MyContext } from '../family/family-repository';

/**
 * When the guardian's session on the child's phone ends by itself. Phone-only numbers (the database
 * never sees this session as different from the web's), so they live here, not in rules_config.
 * - background: the app went to the background and stayed there longer than this;
 * - idle: no touch on the parents' area for this long.
 * Closing the app ends it too: the session lives only in memory.
 */
export const PARENTS_AREA_LIMITS = Object.freeze({
  backgroundMs: 60_000,
  idleMs: 10 * 60_000,
});

/**
 * Who signed in, on the child's phone:
 * - allowed: a guardian of the child's own family;
 * - other_family: a guardian, of another family;
 * - no_family: an account with no family yet (or anything that is not a guardian).
 */
export type ParentsAreaAccess = 'allowed' | 'other_family' | 'no_family';

export function parentsAreaAccess(child: MyContext, signedIn: MyContext | null): ParentsAreaAccess {
  if (signedIn?.profile.kind !== 'guardian') return 'no_family';
  return signedIn.family.id === child.family.id ? 'allowed' : 'other_family';
}

/** Why the guardian's session ended by itself. */
export type ParentsAreaTimeout = 'background' | 'idle';

export interface ParentsAreaClock {
  /** Now, in milliseconds. */
  now: number;
  /** The last touch on the parents' area (or when it opened). */
  lastTouchAt: number;
  /** When the app went to the background; null while in the foreground. */
  backgroundSince: number | null;
}

/** null while the session may go on; otherwise why it ends. The background is checked first. */
export function parentsAreaTimeout({ now, lastTouchAt, backgroundSince }: ParentsAreaClock): ParentsAreaTimeout | null {
  if (backgroundSince !== null && now - backgroundSince > PARENTS_AREA_LIMITS.backgroundMs) return 'background';
  if (now - lastTouchAt >= PARENTS_AREA_LIMITS.idleMs) return 'idle';
  return null;
}
