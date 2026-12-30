import type { ChildDaySubscription } from '@hackathon/core';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useDispatch } from 'react-redux';

import { api, useRepositories } from '@/lib/store';

/**
 * Keeps "Meu progresso" live (ADR-009, B5-2): a new footprint (or one a correction took back) and a
 * level that moved invalidate the SkillProgress tag, and the skills are read again. Open only in the
 * foreground, as the crystals' channel; a reconnection and the return read again, since what changed
 * meanwhile is not replayed.
 */
export function useSkillProgressRealtime(childId: string) {
  const getRepositories = useRepositories();
  const dispatch = useDispatch();

  useEffect(() => {
    const refresh = () => dispatch(api.util.invalidateTags(['SkillProgress']));
    let subscription: ChildDaySubscription | null = null;

    const open = () => {
      let subscribedBefore = false;
      subscription = getRepositories().skills.subscribeToSkillProgress(childId, refresh, (status) => {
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
