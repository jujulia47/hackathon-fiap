import { afterAll, describe, expect, it } from 'vitest';
import { createSupabaseMobileClient, type SessionStorage } from '../supabase/mobile-client';
import { cleanup, publishableKey, trackUser, url } from '../supabase/test-support';
import { signInAnonymously } from './anonymous-session';
import { currentUserId, signOutHere } from './device-session';

afterAll(cleanup);

/** The phone's storage, in memory. */
function memoryStorage(): SessionStorage & { keys: () => string[] } {
  const items = new Map<string, string>();
  return {
    getItem: async (key) => items.get(key) ?? null,
    setItem: async (key, value) => void items.set(key, value),
    removeItem: async (key) => void items.delete(key),
    keys: () => [...items.keys()],
  };
}

describe('the phone session', () => {
  it('starts with none, keeps the anonymous session in the storage and forgets it on sign out', async () => {
    const storage = memoryStorage();
    const client = createSupabaseMobileClient({ url, key: publishableKey, storage });
    expect(await currentUserId(client)).toEqual({ ok: true, value: null });

    const { userId } = await signInAnonymously(client);
    trackUser(userId);
    expect(await currentUserId(client)).toEqual({ ok: true, value: userId });
    expect(storage.keys()).toHaveLength(1);

    // A new client on the same storage: the app opened again.
    const reopened = createSupabaseMobileClient({ url, key: publishableKey, storage });
    expect(await currentUserId(reopened)).toEqual({ ok: true, value: userId });

    await signOutHere(reopened);
    expect(storage.keys()).toHaveLength(0);
    expect(await currentUserId(reopened)).toEqual({ ok: true, value: null });
    for (const each of [client, reopened]) await each.auth.stopAutoRefresh();
  });
});
