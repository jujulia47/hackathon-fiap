import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { askPermission, readPermission, type NotificationPermission } from '@/lib/reminders/notifications';

export type PermissionState = { status: NotificationPermission; canAskAgain: boolean } | null;

// One answer for the whole app: the reminders' sync and the intro in "Meu dia" read the same one, so
// "Ativar avisos" schedules at once.
let state: PermissionState = null;
const listeners = new Set<() => void>();
const set = (next: PermissionState) => {
  state = next;
  listeners.forEach((listener) => listener());
};

async function refresh() {
  try {
    set(await readPermission());
  } catch {
    set({ status: 'undetermined', canAskAgain: false });
  }
}

/** For tests: forget the answer read before. */
export function resetPermissionState() {
  state = null;
}

/**
 * The notifications' permission (null while it is read), read again when the app comes back to the
 * foreground: it may have been turned on in the phone's settings meanwhile.
 */
export function useNotificationPermission() {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );

  useEffect(() => {
    void refresh();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refresh();
    });
    return () => subscription.remove();
  }, []);

  const ask = useCallback(async () => {
    try {
      await askPermission();
    } finally {
      await refresh();
    }
  }, []);

  return { permission: current, ask };
}
