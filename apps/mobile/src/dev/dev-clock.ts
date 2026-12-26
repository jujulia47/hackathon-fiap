// The development clock: the real time, or a chosen hour of today (on this phone's time zone) that
// keeps running from there. The catalog sets it to check the four periods of "Meu dia" without
// waiting. Loaded only by src/lib/time/clock.ts inside if (__DEV__).
import type { Clock } from '@/lib/time/clock';

let offsetMs = 0;
let pinnedHour: number | null = null;
const listeners = new Set<() => void>();

export const devClock: Clock = {
  now: () => new Date(Date.now() + offsetMs),
  subscribe: (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

/** Today at hour:00 (this phone's time zone) from now on, running; null goes back to the real time. */
export function setDevHour(hour: number | null): void {
  pinnedHour = hour;
  if (hour === null) {
    offsetMs = 0;
  } else {
    const real = new Date();
    const target = new Date(real);
    target.setHours(hour, 0, 0, 0);
    offsetMs = target.getTime() - real.getTime();
  }
  listeners.forEach((listener) => listener());
}

/** The hour chosen in the catalog, or null when the clock is the real one. */
export function devHour(): number | null {
  return pinnedHour;
}
