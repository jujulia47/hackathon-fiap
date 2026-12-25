import { fail, ok, ruleError, type MyContext } from '@hackathon/core';
import { describe, expect, it, vi } from 'vitest';
import type { Repositories } from '@/lib/repositories/browser';
import { api } from './api';
import { makeStore, type AppStore } from './store';

const CONTEXT: MyContext = {
  profile: { id: 'p1', kind: 'guardian', displayName: 'Ana', avatarColor: 'teal' },
  family: { id: 'f1', name: 'Família', timezone: 'America/Sao_Paulo' },
  mode: null,
};

function fakeRepositories(overrides: Partial<Repositories['family']> = {}, invites: Partial<Repositories['invites']> = {}) {
  const family = { getMyContext: vi.fn(async () => ok(CONTEXT)), updateFamily: vi.fn(), ...overrides };
  return { family, invites } as unknown as Repositories;
}

describe('api', () => {
  it('queries go through the repositories of the store', async () => {
    const repositories = fakeRepositories();
    const store = makeStore(() => repositories);
    const result = await store.dispatch(api.endpoints.getMyContext.initiate());
    expect(result.data).toEqual(CONTEXT);
    expect(repositories.family.getMyContext).toHaveBeenCalledOnce();
  });

  it('a RuleError arrives as the error of the query, as it is', async () => {
    const store = makeStore(() =>
      fakeRepositories({ getMyContext: vi.fn(async () => fail(ruleError('not_found'))) }),
    );
    const result = await store.dispatch(api.endpoints.getMyContext.initiate());
    expect(result.error).toEqual({ kind: 'rule', code: 'not_found' });
  });

  it('the cause of an InfrastructureError is kept serializable', async () => {
    const store = makeStore(() =>
      fakeRepositories({
        getMyContext: vi.fn(async () => fail({ kind: 'infrastructure' as const, cause: new TypeError('fetch failed') })),
      }),
    );
    const result = await store.dispatch(api.endpoints.getMyContext.initiate());
    expect(result.error).toEqual({
      kind: 'infrastructure',
      cause: { name: 'TypeError', message: 'fetch failed', code: undefined },
    });
  });

  it('a mutation invalidates the tags it changes, so the context is read again', async () => {
    const updated = { id: 'f1', name: 'Família Nova', timezone: 'America/Sao_Paulo' };
    const repositories = fakeRepositories({ updateFamily: vi.fn(async () => ok(updated)) });
    const store = makeStore(() => repositories);
    const subscription = store.dispatch(api.endpoints.getMyContext.initiate());
    await subscription;
    await store.dispatch(api.endpoints.updateFamily.initiate({ name: 'Família Nova', timezone: 'America/Sao_Paulo' }));
    await vi.waitFor(() => expect(repositories.family.getMyContext).toHaveBeenCalledTimes(2));
    subscription.unsubscribe();
  });

  // B3-6, item 0: whoever reads the context right after the form navigates sees the family, not the
  // old "no family" answer still in the cache.
  it.each([
    [
      'createFamily',
      (store: AppStore) =>
        store
          .dispatch(
            api.endpoints.createFamily.initiate({
              familyName: 'Família',
              displayName: 'Ana',
              avatarColor: 'teal',
              timezone: 'America/Sao_Paulo',
            }),
          )
          .unwrap(),
    ],
    [
      'acceptInvite',
      (store: AppStore) =>
        store.dispatch(api.endpoints.acceptInvite.initiate({ code: 'ABCD2345', displayName: 'Ana', avatarColor: 'teal' })).unwrap(),
    ],
  ] as const)('%s puts the new context in the cache before it resolves', async (_name, mutate) => {
    const repositories = fakeRepositories(
      { getMyContext: vi.fn(async () => ok(null)), createFamily: vi.fn(async () => ok(CONTEXT)) },
      { acceptInvite: vi.fn(async () => ok(CONTEXT)) },
    );
    const store = makeStore(() => repositories);
    const subscription = store.dispatch(api.endpoints.getMyContext.initiate());
    expect((await subscription).data).toBeNull();

    await mutate(store);
    expect(api.endpoints.getMyContext.select()(store.getState()).data).toEqual(CONTEXT);
    subscription.unsubscribe();
  });
});
