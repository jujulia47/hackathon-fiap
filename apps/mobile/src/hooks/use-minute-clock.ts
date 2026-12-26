import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { clock } from '@/lib/time/clock';
import { msUntilNextMinute } from '@/lib/time/family-time';

/**
 * The current time, changing when the minute changes (not 60 seconds after the screen opened), and
 * read again when the app comes back to the foreground, where timers stood still.
 */
export function useMinuteClock(): Date {
  const [now, setNow] = useState(() => clock.now());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = clock.now();
      setNow(current);
      timer = setTimeout(tick, msUntilNextMinute(current));
    };
    timer = setTimeout(tick, msUntilNextMinute(clock.now()));
    // The development clock can jump to another hour: read it again at once.
    const unsubscribe = clock.subscribe(() => {
      clearTimeout(timer);
      tick();
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      clearTimeout(timer);
      tick();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
      unsubscribe();
    };
  }, []);

  return now;
}
