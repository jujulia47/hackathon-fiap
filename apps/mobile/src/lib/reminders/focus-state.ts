// Whether focus mode is on (B4-6): the foreground handler reads it to keep the app's reminders from
// showing, and the reminders' sync reads when it started and ended, to bring back what fell inside
// it. Module state, since the handler lives outside React; screens use useFocusWindow().
import type { FocusWindow } from '@hackathon/core';
import { useSyncExternalStore } from 'react';

let current: FocusWindow | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Focus mode opened. */
export function startFocus(now: Date = new Date()) {
  current = { startedAt: now, endedAt: null };
  notify();
}

/**
 * Focus mode closed: the window stays, ended, until the next focus mode, so every plan after it brings
 * back (once, a few seconds later) what fell inside it.
 */
export function endFocus(now: Date = new Date()) {
  if (!current || current.endedAt) return;
  current = { startedAt: current.startedAt, endedAt: now };
  notify();
}

/** No window at all (a test starts fresh). */
export function clearFocus() {
  current = null;
  notify();
}

export function isFocusActive(): boolean {
  return current !== null && current.endedAt === null;
}

export function focusWindow(): FocusWindow | null {
  return current;
}

export function useFocusWindow(): FocusWindow | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    focusWindow,
    focusWindow,
  );
}
