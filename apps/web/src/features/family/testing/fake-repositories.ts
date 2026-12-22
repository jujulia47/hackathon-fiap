// In-memory repositories for the stories and tests of the family screens: no Supabase, and each
// call answers as the story needs (at once, never, or with an error).
import {
  fail,
  ok,
  type ChildMember,
  type FamilyMember,
  type MyContext,
  type RepositoryError,
  type RepositoryResult,
} from '@hackathon/core';
import type { Repositories } from '@/lib/repositories/browser';

/** ok: answers at once; pending: never answers (the "sending" state); or fails with the error. */
export type FakeBehavior = 'ok' | 'pending' | { error: RepositoryError };

export const FAKE_CONTEXT: MyContext = {
  profile: { id: 'guardian-1', kind: 'guardian', displayName: 'Ana Souza', avatarColor: 'teal' },
  family: { id: 'family-1', name: 'Família Souza', timezone: 'America/Sao_Paulo' },
  mode: null,
};

export const FAKE_CHILD: ChildMember = {
  kind: 'child',
  id: 'child-1',
  displayName: 'Bia Souza',
  avatarColor: 'gold',
  mode: 'child',
  birthMonth: '2018-03-01',
  autoReleaseConfirmation: false,
  paired: false,
};

export interface FakeOptions {
  /** How the mutations answer. */
  mutations?: FakeBehavior;
  /** How the queries answer. */
  queries?: FakeBehavior;
  context?: MyContext | null;
  members?: FamilyMember[];
  /** Receives every mutation call, for the tests. */
  onCall?: (method: string, input: unknown) => void;
}

function answer<T>(behavior: FakeBehavior, value: () => T): RepositoryResult<T> {
  if (behavior === 'pending') return new Promise(() => {});
  if (behavior === 'ok') return Promise.resolve(ok(value()));
  return Promise.resolve(fail(behavior.error));
}

export function fakeRepositories({
  mutations = 'ok',
  queries = 'ok',
  context = FAKE_CONTEXT,
  members = [],
  onCall,
}: FakeOptions = {}): Repositories {
  const list = [...members];
  const mutate = <T>(method: string, input: unknown, value: () => T) => {
    onCall?.(method, input);
    return answer(mutations, value);
  };

  const family = {
    getMyContext: () => answer(queries, () => context),
    listMembers: () => answer(queries, () => [...list]),
    createFamily: (input: { familyName: string; displayName: string; avatarColor: MyContext['profile']['avatarColor'] }) =>
      mutate('createFamily', input, () => FAKE_CONTEXT),
    addChild: (input: Omit<ChildMember, 'kind' | 'id' | 'autoReleaseConfirmation' | 'paired'>) =>
      mutate('addChild', input, () => {
        const child: ChildMember = { ...input, kind: 'child', id: `child-${list.length + 1}`, autoReleaseConfirmation: false, paired: false };
        list.push(child);
        return child;
      }),
    updateChild: (input: Omit<ChildMember, 'kind' | 'id' | 'mode' | 'paired'> & { childId: string }) =>
      mutate('updateChild', input, () => {
        const { childId, ...changes } = input;
        const index = list.findIndex((member) => member.id === childId);
        const current = (list[index] as ChildMember | undefined) ?? FAKE_CHILD;
        const updated: ChildMember = { ...current, ...changes };
        if (index >= 0) list[index] = updated;
        return updated;
      }),
  };
  const invites = {
    acceptInvite: (input: unknown) => mutate('acceptInvite', input, () => FAKE_CONTEXT),
  };
  return { family, invites } as unknown as Repositories;
}
