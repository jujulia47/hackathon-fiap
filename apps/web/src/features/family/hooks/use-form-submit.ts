'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { focusField } from '@/components/ui/error-summary';

/**
 * Helpers every family form shares:
 * - submit: runs the task once at a time, so a double click (or Enter twice) sends one request;
 * - focusAfterRender: moves focus to an element (a field, the error summary) once the next render
 *   is on screen, for errors that only appear after the state changes.
 */
export function useFormSubmit() {
  const busy = useRef(false);
  const [focusTarget, setFocusTarget] = useState<{ id: string } | null>(null);

  useEffect(() => {
    if (focusTarget) focusField(focusTarget.id);
  }, [focusTarget]);

  const submit = useCallback(async (task: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await task();
    } finally {
      busy.current = false;
    }
  }, []);

  // A new object each time, so asking twice for the same field focuses it again.
  const focusAfterRender = useCallback((id: string) => setFocusTarget({ id }), []);

  return { submit, focusAfterRender };
}
