// Realtime for the guardians' web (ADR-009, B4-2): one channel per family that says which table
// changed, so the screens read again what depends on it. It says only that something changed, not
// what: the screens read through their repositories, with the same rules as always.
import type { ChildDayChannelStatus, ChildDaySubscription } from '../tasks/occurrence-repository';

/** The tables the family's channel listens to. */
export const FAMILY_LIVE_SOURCES = [
  'occurrences',
  'tasks',
  'help_requests',
  'audit_log',
  'devices',
  'choice_group_days',
  'ledger_entries',
  // B5-2: the children's footprints and levels ("Habilidades" in the child's profile).
  'footprints',
  'child_skills',
] as const;
export type FamilyLiveSource = (typeof FAMILY_LIVE_SOURCES)[number];

export type FamilyChannelStatus = ChildDayChannelStatus;

export interface FamilyLiveRepository {
  /**
   * onStatus says when the channel is live ('subscribed', also after a reconnection: the screens read
   * again, since changes made while it was down are not replayed) or failed ('error').
   */
  subscribeToFamily(
    familyId: string,
    onChange: (source: FamilyLiveSource) => void,
    onStatus?: (status: FamilyChannelStatus) => void,
  ): ChildDaySubscription;
}
