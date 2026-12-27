import type { ChildDaySubscription } from '@hackathon/core';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useDispatch } from 'react-redux';

import { api, LIVE_TAGS, useRepositories } from '@/lib/store';

/**
 * Keeps the child's day live (ADR-009): a change to one of the child's occurrences or tasks
 * invalidates the Occurrences tag, and the day is read again. The channel is open only while the
 * app is in the foreground: it closes in the background and opens again on return, with one read
 * of the day, since changes made while it was closed are not replayed. A reconnection (the channel
 * subscribed again) reads the day too, for the same reason.
 */
export function useChildDayRealtime(childId: string) {
  const getRepositories = useRepositories();
  const dispatch = useDispatch();

  useEffect(() => {
    const refresh = () => dispatch(api.util.invalidateTags(['Occurrences']));
    // A (re)connection or the return to the foreground: what changed meanwhile was not replayed.
    const refreshAll = () => dispatch(api.util.invalidateTags([...LIVE_TAGS]));
    let subscription: ChildDaySubscription | null = null;

    const open = () => {
      let subscribedBefore = false;
      subscription = getRepositories().occurrences.subscribeToChildDay(childId, refresh, (status) => {
        if (status !== 'subscribed') return;
        if (subscribedBefore) refreshAll();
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
        refreshAll();
      }
    });
    return () => {
      appState.remove();
      close();
    };
  }, [childId, dispatch, getRepositories]);
}
