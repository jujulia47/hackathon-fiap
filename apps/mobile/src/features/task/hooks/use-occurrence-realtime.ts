import type { ChildDaySubscription } from '@hackathon/core';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useDispatch } from 'react-redux';

import { api, LIVE_TAGS, useRepositories } from '@/lib/store';

/**
 * Keeps the open task live (ADR-009): a change to the occurrence (approved, sent to review, canceled
 * by the guardians) or to its help requests (attended) reads it again. Like the day, the channel is
 * open only in the foreground; on return it opens again with one read, since changes made while it
 * was closed are not replayed, and a reconnection reads it too.
 */
export function useOccurrenceRealtime(occurrenceId: string) {
  const getRepositories = useRepositories();
  const dispatch = useDispatch();

  useEffect(() => {
    const refresh = () => dispatch(api.util.invalidateTags([{ type: 'Occurrences', id: occurrenceId }]));
    // A (re)connection or the return to the foreground: what changed meanwhile was not replayed.
    const refreshAll = () => dispatch(api.util.invalidateTags([...LIVE_TAGS]));
    let subscription: ChildDaySubscription | null = null;

    const open = () => {
      let subscribedBefore = false;
      subscription = getRepositories().occurrences.subscribeToOccurrence(occurrenceId, refresh, (status) => {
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
  }, [occurrenceId, dispatch, getRepositories]);
}
