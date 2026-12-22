import { fail, ok, ruleError, type MyContext } from '@hackathon/core';
import { describe, expect, it, vi } from 'vitest';
import type { Repositories } from '@/lib/repositories/browser';
import { api } from './api';
import { makeStore } from './store';

const CONTEXT: MyContext = {
  profile: { id: 'p1', kind: 'guardian', displayName: 'Ana', avatarColor: 'teal' },
  family: { id: 'f1', name: 'Família', timezone: 'America/Sao_Paulo' },
  mode: null,
};

function fakeRepositories(overrides: Partial<Repositories['family']> = {}) {
  const family = { getMyContext: vi.fn(async () => ok(CONTEXT)), updateFamily: vi.fn(), ...overrides };
  return { family } as unknown as Repositories;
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
});
