import { parentsAreaTimeout, type ParentsAreaTimeout } from '@hackathon/core';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { clock } from '@/lib/time/clock';

/** How often the idle time is checked while the area is open (the limit is 10 minutes). */
const CHECK_EVERY_MS = 15_000;

/**
 * The guardian's session on the child's phone ends by itself (B5-0, PARENTS_AREA_LIMITS in the core):
 * after more than a minute in the background (checked when the app comes back: timers do not run
 * in the background) and after 10 minutes without a touch. Returns touch(), for every touch on the
 * area. onTimeout runs once.
 */
export function useParentsAreaTimeout(onTimeout: (reason: ParentsAreaTimeout) => void): () => void {
  const lastTouchAt = useRef(clock.now().getTime());
  const backgroundSince = useRef<number | null>(null);
  const done = useRef(false);
  const latest = useRef(onTimeout);
  useEffect(() => {
    latest.current = onTimeout;
  });

  const check = useCallback(() => {
    if (done.current) return;
    const reason = parentsAreaTimeout({ now: clock.now().getTime(), lastTouchAt: lastTouchAt.current, backgroundSince: backgroundSince.current });
    if (reason) {
      done.current = true;
      latest.current(reason);
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(check, CHECK_EVERY_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        backgroundSince.current ??= clock.now().getTime();
      } else if (state === 'active') {
        check();
        backgroundSince.current = null;
      }
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [check]);

  return useCallback(() => {
    lastTouchAt.current = clock.now().getTime();
  }, []);
}
