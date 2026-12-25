import { remainingSeconds } from '@hackathon/core';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { loadTimer, saveTimer } from '@/features/task/lib/timer-storage';

/** How often the time spent is written while the clock runs (and always when it stops). */
const SAVE_EVERY_SECONDS = 5;

export interface SuggestedTimer {
  /** False when the task has no suggested time: the clock is not shown. */
  visible: boolean;
  totalSeconds: number;
  remainingSeconds: number;
  /** The clock stands still: paused by the child or the app, or the task is not in progress. */
  paused: boolean;
  /** Paused by the child or the app (help asked, app in the background): "Retomar o tempo". */
  heldByChild: boolean;
  pause: () => void;
  resume: () => void;
}

/**
 * The suggested time of an occurrence (docs/planejamento: Regras de execução). It runs while the task
 * is in progress, stops at zero without changing anything, and stands still when the child pauses
 * it, when help is asked (the screen calls pause) and when the app goes to the background; the child
 * resumes it. The time spent is kept on this phone per occurrence and survives closing the app.
 */
export function useSuggestedTimer(occurrenceId: string, timerMinutes: number | null, taskRunning: boolean): SuggestedTimer {
  const totalSeconds = timerMinutes ? timerMinutes * 60 : 0;
  const [loaded, setLoaded] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [held, setHeld] = useState(false);
  // The latest time spent, for the interval and the save, which must not restart every second.
  const elapsedRef = useRef(0);
  useEffect(() => {
    elapsedRef.current = elapsed;
  });

  useEffect(() => {
    let alive = true;
    void loadTimer(occurrenceId).then((saved) => {
      if (!alive) return;
      if (saved) {
        setElapsed(saved.elapsedSeconds);
        setHeld(saved.paused);
      }
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, [occurrenceId]);

  // The background holds the clock: timers stand still there, and the child chooses to go on.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') setHeld(true);
    });
    return () => subscription.remove();
  }, []);

  const running = loaded && totalSeconds > 0 && taskRunning && !held && elapsed < totalSeconds;

  useEffect(() => {
    if (!running) return;
    const startedAt = Date.now();
    const base = elapsedRef.current;
    const tick = setInterval(() => {
      setElapsed(Math.min(totalSeconds, base + (Date.now() - startedAt) / 1000));
    }, 1000);
    return () => clearInterval(tick);
  }, [running, totalSeconds]);

  // Saved every few seconds while running, and whenever it stops or is held.
  const savedBucket = Math.floor(elapsed / SAVE_EVERY_SECONDS);
  useEffect(() => {
    if (!loaded || totalSeconds === 0) return;
    void saveTimer(occurrenceId, { elapsedSeconds: elapsedRef.current, paused: held });
  }, [loaded, occurrenceId, totalSeconds, held, running, savedBucket]);

  return {
    visible: totalSeconds > 0,
    totalSeconds,
    remainingSeconds: timerMinutes ? remainingSeconds(timerMinutes, elapsed) : 0,
    paused: !running && elapsed < totalSeconds,
    heldByChild: held,
    pause: () => setHeld(true),
    resume: () => setHeld(false),
  };
}
