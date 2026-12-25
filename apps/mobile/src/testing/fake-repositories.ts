// In-memory repositories for the tests of the phone's screens: no network, no Supabase. Every method
// is a jest.fn, so a test changes an answer or checks a call.
import { jest } from '@jest/globals';
import {
  fail,
  ok,
  type ChildDayChannelStatus,
  type MyContext,
  type OccurrenceListItem,
  type OccurrenceRange,
  type RepositoryError,
} from '@hackathon/core';

import type { Repositories } from '@/lib/repositories/repositories';

export const FAKE_CHILD_CONTEXT: MyContext = {
  profile: { id: 'child-1', kind: 'child', displayName: 'Luísa Souza', avatarColor: 'gold' },
  family: { id: 'family-1', name: 'Família Souza', timezone: 'America/Sao_Paulo' },
  mode: 'child',
};

export interface FakeOptions {
  /** The user of the saved session (null: none), or an error (offline). */
  userId?: string | null | RepositoryError;
  /** What getMyContext answers. */
  context?: MyContext | null | RepositoryError;
  /** What pairDevice answers. */
  pair?: MyContext | RepositoryError;
  /** What listOccurrences answers: the child's day. */
  day?: OccurrenceListItem[] | RepositoryError;
}

/** An occurrence of Luísa's day, 22/12, at 7h in São Paulo unless told otherwise. */
export function fakeOccurrence(overrides: Partial<OccurrenceListItem> & { id: string }): OccurrenceListItem {
  return {
    taskId: `task-${overrides.id}`,
    childId: 'child-1',
    day: '2026-12-22',
    scheduledAt: '2026-12-22T10:00:00Z',
    status: 'todo',
    crystals: 10,
    needsConfirmation: false,
    postponeCount: 0,
    childPostponeCount: 0,
    remindersSent: 0,
    revisionCount: 0,
    revisionNote: null,
    correctionCount: 0,
    mark: null,
    completedStepPositions: [],
    doneAt: null,
    approvedAt: null,
    approvedBy: null,
    awaitingConfirmationSince: null,
    pausedAt: null,
    reviewStartedOn: null,
    canceledReason: null,
    task: { title: 'Arrumar a cama', icon: 'bed', category: 'home', stepCount: 0 },
    ...overrides,
  } as OccurrenceListItem;
}

const isError = (value: unknown): value is RepositoryError =>
  typeof value === 'object' && value !== null && 'kind' in value;

const answer = <T,>(value: T | RepositoryError) => Promise.resolve(isError(value) ? fail(value) : ok(value as T));

/**
 * The Realtime channel of the child's day, in memory: change() delivers a change to the open
 * subscriptions, as Supabase would; open counts the subscriptions not closed yet.
 */
function fakeChildDayChannel() {
  type Listener = { onChange: () => void; onStatus?: (status: ChildDayChannelStatus) => void; open: boolean };
  const listeners: Listener[] = [];
  const subscribeToChildDay = jest.fn(
    (_childId: string, onChange: () => void, onStatus?: (status: ChildDayChannelStatus) => void) => {
      const listener: Listener = { onChange, onStatus, open: true };
      listeners.push(listener);
      // Supabase confirms the subscription a moment later.
      void Promise.resolve().then(() => listener.open && onStatus?.('subscribed'));
      return {
        unsubscribe: jest.fn(() => {
          listener.open = false;
          return Promise.resolve();
        }),
      };
    },
  );
  return {
    subscribeToChildDay,
    change: () => listeners.filter((listener) => listener.open).forEach((listener) => listener.onChange()),
    get open() {
      return listeners.filter((listener) => listener.open).length;
    },
  };
}

export function fakeRepositories({
  userId = null,
  context = FAKE_CHILD_CONTEXT,
  pair = FAKE_CHILD_CONTEXT,
  day = [],
}: FakeOptions = {}) {
  const session = {
    userId: jest.fn(() => answer<string | null>(userId)),
    signInAnonymously: jest.fn(() => answer<string>('anonymous-1')),
    signOut: jest.fn(() => Promise.resolve()),
    setAutoRefresh: jest.fn(),
  };
  const family = { getMyContext: jest.fn(() => answer<MyContext | null>(context)) };
  const devices = {
    pairDevice: jest.fn((_input: { code: string; platform: string }) => answer<MyContext>(pair)),
    touchDevice: jest.fn(() => answer<void>(undefined)),
  };
  const channel = fakeChildDayChannel();
  const occurrences = {
    listOccurrences: jest.fn((_range: OccurrenceRange) => answer<OccurrenceListItem[]>(day)),
    subscribeToChildDay: channel.subscribeToChildDay,
  };
  const repositories = { session, family, devices, tasks: {}, occurrences };
  return { ...repositories, channel, all: repositories as unknown as Repositories };
}
