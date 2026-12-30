import {
  FAMILY_LIVE_SOURCES,
  type ChildDaySubscription,
  type FamilyChannelStatus,
  type FamilyLiveRepository,
  type FamilyLiveSource,
} from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { channelTopic, onRowChanges, openAuthorizedChannel } from '../realtime';

/** help_requests, devices and child_skills have no family_id: only their RLS narrows what arrives. */
const UNFILTERED: ReadonlySet<FamilyLiveSource> = new Set(['help_requests', 'devices', 'child_skills']);

/**
 * The guardians' web (B4-2): one channel for the family's occurrences, tasks, help requests, audit
 * log, devices, choice group days, ledger entries (B4-7), footprints and levels (B5-2). Realtime checks each change against the subscriber's select policies (and the
 * column grants), so the family filter only saves traffic; the tables without family_id rely on
 * the RLS alone. Each change (insert or update) says only which table changed. The channel joins
 * once Realtime has the user's token (openAuthorizedChannel): in the browser the session comes from
 * the cookies, asynchronously.
 */
export class SupabaseFamilyLiveRepository implements FamilyLiveRepository {
  constructor(private readonly client: DatabaseClient) {}

  subscribeToFamily(
    familyId: string,
    onChange: (source: FamilyLiveSource) => void,
    onStatus?: (status: FamilyChannelStatus) => void,
  ): ChildDaySubscription {
    return openAuthorizedChannel(
      this.client,
      channelTopic(`family:${familyId}`),
      (channel) => {
        let bound = channel;
        for (const table of FAMILY_LIVE_SOURCES) {
          const filter = UNFILTERED.has(table) ? undefined : `family_id=eq.${familyId}`;
          bound = onRowChanges(bound, table, filter, () => onChange(table));
        }
        return bound;
      },
      onStatus,
    );
  }
}
