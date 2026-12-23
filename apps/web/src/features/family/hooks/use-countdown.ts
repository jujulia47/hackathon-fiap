'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { secondsLeft } from '@/features/family/lib/pairing-countdown';

const SECOND = 1000;

/**
 * Seconds left until the deadline (a time in ms), refreshed every second; null without a deadline
 * and on the server. The interval stops with the component or when the deadline goes away.
 */
export function useCountdown(deadline: number | null): number | null {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (deadline === null) return () => {};
      const timer = window.setInterval(onChange, SECOND);
      return () => window.clearInterval(timer);
    },
    [deadline],
  );
  // A number: the snapshot stays the same within a second, as useSyncExternalStore needs.
  const snapshot = () => (deadline === null ? null : secondsLeft(deadline, Date.now()));
  return useSyncExternalStore(subscribe, snapshot, () => null);
}
