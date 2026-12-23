// In-memory repositories for the tests of the phone's screens: no network, no Supabase. Every method
// is a jest.fn, so a test changes an answer or checks a call.
import { jest } from '@jest/globals';
import { fail, ok, type MyContext, type RepositoryError } from '@hackathon/core';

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
}

const isError = (value: unknown): value is RepositoryError =>
  typeof value === 'object' && value !== null && 'kind' in value;

const answer = <T,>(value: T | RepositoryError) => Promise.resolve(isError(value) ? fail(value) : ok(value as T));

export function fakeRepositories({ userId = null, context = FAKE_CHILD_CONTEXT, pair = FAKE_CHILD_CONTEXT }: FakeOptions = {}) {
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
  const repositories = { session, family, devices, tasks: {}, occurrences: {} };
  return { ...repositories, all: repositories as unknown as Repositories };
}
