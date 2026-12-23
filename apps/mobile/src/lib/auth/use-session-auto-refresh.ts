import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useRepositories } from '@/lib/store';

/**
 * The token refresh runs only in the foreground, as Supabase's React Native guide asks: started when
 * the app is active, stopped when it goes to the background. Registered once, at the root.
 */
export function useSessionAutoRefresh() {
  const repositories = useRepositories();
  useEffect(() => {
    const { session } = repositories();
    session.setAutoRefresh(AppState.currentState === 'active');
    const subscription = AppState.addEventListener('change', (state) => session.setAutoRefresh(state === 'active'));
    return () => {
      subscription.remove();
      session.setAutoRefresh(false);
    };
  }, [repositories]);
}
