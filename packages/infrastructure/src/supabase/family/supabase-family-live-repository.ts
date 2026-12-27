import {
  FAMILY_LIVE_SOURCES,
  type ChildDaySubscription,
  type FamilyChannelStatus,
  type FamilyLiveRepository,
  type FamilyLiveSource,
} from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { channelTopic, openAuthorizedChannel } from '../realtime';

/** help_requests has no family_id: only its RLS (through the occurrence) narrows what arrives. */
const UNFILTERED: ReadonlySet<FamilyLiveSource> = new Set(['help_requests', 'devices']);

/**
 * The guardians' web (B4-2): one channel for the family's occurrences, tasks, help requests, audit
 * log and devices. Realtime checks each change against the subscriber's select policies (and the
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
          const filter = UNFILTERED.has(table) ? {} : { filter: `family_id=eq.${familyId}` };
          // Inserts and updates only: Realtime cannot check a deleted row against the RLS or the
          // filter, so a delete anywhere (a family removed, with its cascade) would reach every
          // subscriber. The app deletes none of these rows.
          for (const event of ['INSERT', 'UPDATE'] as const) {
            bound = bound.on('postgres_changes', { event, schema: 'public', table, ...filter }, () => onChange(table));
          }
        }
        return bound;
      },
      onStatus,
    );
  }
}
