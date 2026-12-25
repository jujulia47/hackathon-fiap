import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { msUntilNextMinute } from '@/features/child/lib/family-time';

/**
 * The current time, changing when the minute changes (not 60 seconds after the screen opened), and
 * read again when the app comes back to the foreground, where timers stood still.
 */
export function useMinuteClock(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = new Date();
      setNow(current);
      timer = setTimeout(tick, msUntilNextMinute(current));
    };
    timer = setTimeout(tick, msUntilNextMinute(new Date()));
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      clearTimeout(timer);
      tick();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  return now;
}
