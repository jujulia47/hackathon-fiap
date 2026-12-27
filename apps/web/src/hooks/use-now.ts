'use client';

import { useSyncExternalStore } from 'react';

const MINUTE = 60_000;

const subscribe = (onChange: () => void) => {
  const timer = window.setInterval(onChange, MINUTE);
  return () => window.clearInterval(timer);
};

// Rounded to the minute: the snapshot stays the same between ticks, as useSyncExternalStore needs.
const currentMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;

/** Now, refreshed every minute, for texts such as "expira em 3 horas". null on the server. */
export function useNow(): Date | null {
  const time = useSyncExternalStore(subscribe, currentMinute, () => null);
  return time === null ? null : new Date(time);
}
