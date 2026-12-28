import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useFamilyLiveQuery } from '@/lib/store';

/**
 * The family's channel for the guardian's area (ADR-009, B4-8), the web's: the counts of the tabs
 * and the screens stay live. Open only in the foreground: going to the background removes the
 * subscription (the channel closes); coming back opens it again, and its first "subscribed" reads
 * everything again, since what changed meanwhile is not replayed.
 */
export function useGuardianLive(familyId: string) {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') setActive(false);
      else if (state === 'active') setActive(true);
    });
    return () => subscription.remove();
  }, []);
  useFamilyLiveQuery(familyId, { skip: !active });
}
