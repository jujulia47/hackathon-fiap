// The in-memory expo-notifications of the tests (testing/mock-notifications.ts): what is scheduled,
// the permission and its answer, the foreground handler, and a tap on a notification.
import { jest } from '@jest/globals';

type Request = { identifier: string; content: { title?: string; body?: string; data?: Record<string, unknown> }; trigger: unknown };

interface NotificationsState {
  permission: 'undetermined' | 'granted' | 'denied';
  canAskAgain: boolean;
  answer: 'granted' | 'denied';
  scheduled: Map<string, Request>;
  channels: Map<string, Record<string, unknown>>;
  handler: null | { handleNotification: (notification: unknown) => Promise<Record<string, unknown>> };
  responseListeners: Set<(response: unknown) => void>;
  lastResponse: unknown;
}

export function notificationsMock() {
  const state = (jest.requireMock('expo-notifications') as { __state: NotificationsState }).__state;
  const responseTo = (path: string) => ({
    actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
    notification: { request: { identifier: 'x', content: { data: { path } }, trigger: null }, date: 0 },
  });
  return {
    state,
    /** Back to a fresh phone: nothing scheduled, the permission not asked yet. */
    reset(permission: NotificationsState['permission'] = 'undetermined', answer: NotificationsState['answer'] = 'granted') {
      // The calls of the module's functions too (the in-memory state above is the module's own).
      jest.clearAllMocks();
      Object.assign(state, { permission, answer, canAskAgain: permission !== 'denied', handler: null, lastResponse: null });
      state.scheduled.clear();
      state.channels.clear();
      state.responseListeners.clear();
    },
    scheduled: () => [...state.scheduled.values()].sort((a, b) => a.identifier.localeCompare(b.identifier)),
    /** The person taps a notification while the app runs. */
    tap: (path: string) => state.responseListeners.forEach((listener) => listener(responseTo(path))),
    /** The app opens from a tap on a notification. */
    openedFrom: (path: string) => {
      state.lastResponse = responseTo(path);
    },
    /** What the foreground handler decides for a notification of ours. */
    present: () => state.handler?.handleNotification({ request: { identifier: 'reminder:x', content: {}, trigger: null }, date: 0 }),
  };
}
