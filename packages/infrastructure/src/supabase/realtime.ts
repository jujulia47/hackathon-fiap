// Shared pieces of the Realtime channels (ADR-009): a unique topic per subscription, the channel's
// status in the core's words, a channel that joins with the user's token and closes safely twice,
// and the bindings of inserts and updates (never deletes).
import type { ChildDayChannelStatus, ChildDaySubscription } from '@hackathon/core';
import type { DatabaseClient } from './client';

// No crypto.randomUUID: the phone's engine (Hermes) does not have it.
let channelCount = 0;

/** A topic per subscription: closing one never closes another (the apps reopen them on return). */
export function channelTopic(prefix: string): string {
  return `${prefix}:${++channelCount}`;
}

/** The status of a Supabase channel, as the core names it. */
export function reportStatus(onStatus: ((status: ChildDayChannelStatus) => void) | undefined) {
  return (status: string) => {
    if (status === 'SUBSCRIBED') onStatus?.('subscribed');
    else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') onStatus?.('error');
  };
}

type Channel = ReturnType<DatabaseClient['channel']>;

/**
 * Opens a channel once Realtime has the user's token. In the browser the session is read from the
 * cookies asynchronously: a channel that joined before would join as anon, and the RLS would let
 * nothing through. setAuth() asks the client for the current token first; build adds the bindings.
 */
export function openAuthorizedChannel(
  client: DatabaseClient,
  topic: string,
  build: (channel: Channel) => Channel,
  onStatus: ((status: ChildDayChannelStatus) => void) | undefined,
): ChildDaySubscription {
  let closed = false;
  let channel: Channel | null = null;
  const ready = client.realtime.setAuth().then(
    () => {
      if (closed) return;
      channel = build(client.channel(topic)).subscribe(reportStatus(onStatus));
    },
    // Without the token, no channel (it would hear nothing): the screens fall back on reading.
    () => onStatus?.('error'),
  );
  return {
    unsubscribe: async () => {
      if (closed) return;
      closed = true;
      await ready;
      if (channel) await client.removeChannel(channel);
    },
  };
}

/**
 * Binds the inserts and updates of a table (never "*"): Realtime cannot check a deleted row against
 * the RLS or the filter, so a delete anywhere (another family removed, with its cascade) would reach
 * every subscriber. The apps delete none of the rows they listen to.
 */
export function onRowChanges(channel: Channel, table: string, filter: string | undefined, handler: () => void): Channel {
  let bound = channel;
  for (const event of ['INSERT', 'UPDATE'] as const) {
    bound = bound.on('postgres_changes', { event, schema: 'public', table, ...(filter ? { filter } : {}) }, handler);
  }
  return bound;
}
