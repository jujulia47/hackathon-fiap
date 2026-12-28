import type { ChildDaySubscription } from '@hackathon/core';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useDispatch } from 'react-redux';

import { api, useRepositories } from '@/lib/store';

/**
 * Keeps the child's crystals live (ADR-009, B4-7): a new ledger entry, or a change of the child's
 * occurrences (the crystals on the way), invalidates the Crystals tag, and the balance and the
 * statement are read again. Open only in the foreground, as the day's channel; a reconnection and
 * the return read again, since what changed meanwhile is not replayed.
 */
export function useCrystalsRealtime(childId: string) {
  const getRepositories = useRepositories();
  const dispatch = useDispatch();

  useEffect(() => {
    const refresh = () => dispatch(api.util.invalidateTags(['Crystals']));
    let subscription: ChildDaySubscription | null = null;

    const open = () => {
      let subscribedBefore = false;
      subscription = getRepositories().crystals.subscribeToCrystals(childId, refresh, (status) => {
        if (status !== 'subscribed') return;
        if (subscribedBefore) refresh();
        subscribedBefore = true;
      });
    };
    const close = () => {
      void subscription?.unsubscribe();
      subscription = null;
    };

    if (AppState.currentState !== 'background') open();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'background') close();
      else if (state === 'active' && !subscription) {
        open();
        refresh();
      }
    });
    return () => {
      appState.remove();
      close();
    };
  }, [childId, dispatch, getRepositories]);
}
