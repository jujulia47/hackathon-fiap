// Jest setup file (package.json, jest.setupFiles): expo-notifications has no native module under jest,
// so every test file gets this in-memory stand-in. It keeps what was scheduled, the permission, the
// Android channels and the foreground handler, so a test checks the app's reminders the way the
// system would hold them. Tests reach the state with notificationsMock() (testing/notifications.ts).
import { jest } from '@jest/globals';

// Out of the factory (jest only lets it reach names that start with "mock").
type MockRequest = { identifier: string; content: Record<string, unknown>; trigger: unknown };
type MockListener = (mockResponse: unknown) => void;

jest.mock('expo-notifications', () => {
  const state = {
    // Granted by default, so the screens' tests do not meet the permission's intro; the reminders'
    // tests start from notificationsMock().reset().
    permission: 'granted' as 'undetermined' | 'granted' | 'denied',
    canAskAgain: true,
    /** What requestPermissionsAsync turns the permission into (the person's answer). */
    answer: 'granted' as 'granted' | 'denied',
    scheduled: new Map<string, MockRequest>(),
    channels: new Map<string, Record<string, unknown>>(),
    handler: null as null | { handleNotification: (notification: unknown) => Promise<Record<string, unknown>> },
    responseListeners: new Set<MockListener>(),
    lastResponse: null as unknown,
  };
  const permissionOf = () => ({
    status: state.permission,
    granted: state.permission === 'granted',
    canAskAgain: state.canAskAgain,
    expires: 'never',
  });
  return {
    __esModule: true,
    __state: state,
    AndroidImportance: { DEFAULT: 5, HIGH: 6 },
    AndroidNotificationVisibility: { PUBLIC: 1, PRIVATE: 0 },
    SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
    PermissionStatus: { GRANTED: 'granted', DENIED: 'denied', UNDETERMINED: 'undetermined' },
    DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
    getPermissionsAsync: jest.fn(() => Promise.resolve(permissionOf())),
    requestPermissionsAsync: jest.fn(() => {
      if (state.permission === 'undetermined' || state.canAskAgain) state.permission = state.answer;
      if (state.permission === 'denied') state.canAskAgain = false;
      return Promise.resolve(permissionOf());
    }),
    setNotificationChannelAsync: jest.fn((id: string, channel: Record<string, unknown>) => {
      state.channels.set(id, channel);
      return Promise.resolve(channel);
    }),
    setNotificationHandler: jest.fn((handler: typeof state.handler) => {
      state.handler = handler;
    }),
    scheduleNotificationAsync: jest.fn((request: MockRequest) => {
      state.scheduled.set(request.identifier, request);
      return Promise.resolve(request.identifier);
    }),
    cancelScheduledNotificationAsync: jest.fn((identifier: string) => {
      state.scheduled.delete(identifier);
      return Promise.resolve();
    }),
    getAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve([...state.scheduled.values()])),
    addNotificationResponseReceivedListener: jest.fn((listener: MockListener) => {
      state.responseListeners.add(listener);
      return { remove: () => state.responseListeners.delete(listener) };
    }),
    getLastNotificationResponse: jest.fn(() => state.lastResponse),
    clearLastNotificationResponse: jest.fn(() => {
      state.lastResponse = null;
    }),
  };
});
