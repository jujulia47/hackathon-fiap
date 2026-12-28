import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useTouchDeviceMutation } from '@/lib/store';

/**
 * Tells the database the phone is in use (last_seen_at) when the child's area opens and whenever the
 * app comes back to the foreground. A phone that lost access gets not_found, which makes the opening
 * check run again (and lead to "disconnected").
 */
export function useTouchDevice(enabled = true) {
  const [touch] = useTouchDeviceMutation();
  useEffect(() => {
    // Only the child's own phone (not a guardian's phone in "Usar como", ADR-019).
    if (!enabled) return;
    void touch();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void touch();
    });
    return () => subscription.remove();
  }, [enabled, touch]);
}
