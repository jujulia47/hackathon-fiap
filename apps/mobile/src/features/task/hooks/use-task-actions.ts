import type { RepositoryError } from '@hackathon/core';
import { useRef, useState } from 'react';

import {
  asRepositoryError,
  useMarkStepMutation,
  useOccurrenceActionMutation,
  useRequestHelpMutation,
  type OccurrenceActionName,
} from '@/lib/store';

/** What is running now, so its button shows the loading state. */
export type PendingAction =
  | { kind: 'action'; action: OccurrenceActionName }
  | { kind: 'step'; index: number }
  | { kind: 'help' }
  | null;

/**
 * The child's actions on the open task, one at a time: a second tap (or another button) while one
 * runs is ignored, before any render, so no function is called twice. A failure keeps its error
 * for the AlertBanner and reads the occurrence again: a rule error such as invalid_transition means
 * it changed elsewhere (the guardians canceled it), and the screen shows how it is now.
 */
export function useTaskActions(occurrenceId: string, reload: () => void) {
  const [runAction] = useOccurrenceActionMutation();
  const [markStep] = useMarkStepMutation();
  const [requestHelp] = useRequestHelpMutation();
  const [pending, setPending] = useState<PendingAction>(null);
  const [error, setError] = useState<RepositoryError | null>(null);
  const busy = useRef(false);

  async function perform<T>(which: NonNullable<PendingAction>, call: () => Promise<T>): Promise<T | null> {
    if (busy.current) return null;
    busy.current = true;
    setPending(which);
    setError(null);
    try {
      return await call();
    } catch (caught) {
      setError(asRepositoryError(caught));
      reload();
      return null;
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  return {
    pending,
    error,
    clearError: () => setError(null),
    act: (action: OccurrenceActionName) =>
      perform({ kind: 'action', action }, () => runAction({ occurrenceId, action }).unwrap()),
    toggleStep: (index: number, position: number, done: boolean) =>
      perform({ kind: 'step', index }, () => markStep({ occurrenceId, position, done }).unwrap()),
    askHelp: (stepPosition: number | null) =>
      perform({ kind: 'help' }, () => requestHelp({ occurrenceId, stepPosition }).unwrap()),
  };
}
