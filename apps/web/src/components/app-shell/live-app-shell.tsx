'use client';

import { unreadAlertCount } from '@hackathon/core';
import {
  useFamilyLiveQuery,
  useListAwaitingConfirmationQuery,
  useListOpenHelpRequestsQuery,
  useListSystemNoticesQuery,
} from '@/lib/store';
import { AppShell, type AppShellProps } from './app-shell';

export interface LiveAppShellProps extends Omit<AppShellProps, 'counts'> {
  /** The family whose channel the shell keeps open while the guardian is in the area. */
  familyId: string;
}

/**
 * The AppShell with the family's Realtime channel (ADR-009, B4-2) and the live counts of the menu.
 * The channel is a cache entry of the RTK Query api: this shell is its subscriber, so it opens when
 * the guardian enters the area and closes when the shell unmounts (sign out, leaving the area).
 * Each change invalidates the tags of its table, and the counts read again with the screens.
 */
export function LiveAppShell({ familyId, ...props }: LiveAppShellProps) {
  useFamilyLiveQuery(familyId);
  const queue = useListAwaitingConfirmationQuery();
  const help = useListOpenHelpRequestsQuery();
  const notices = useListSystemNoticesQuery();
  const counts = {
    confirmations: queue.data?.length ?? 0,
    alerts: unreadAlertCount(help.data ?? [], notices.data ?? []),
  };
  return <AppShell {...props} counts={counts} />;
}
