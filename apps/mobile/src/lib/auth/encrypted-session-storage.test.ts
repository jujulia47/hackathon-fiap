import { describe, expect, it } from '@jest/globals';
import * as aesjs from 'aes-js';

import { createEncryptedSessionStorage } from '@/lib/auth/encrypted-session-storage';

const SESSION_KEY = 'sb-project-auth-token';
const SESSION = JSON.stringify({
  access_token: 'eyJhbGciOiJIUzI1NiJ9.access',
  refresh_token: 'refresh-secret',
  user: { id: 'anonymous-1', is_anonymous: true },
});

/** SecureStore and AsyncStorage in memory, to look at what each one keeps. */
function fakeStores() {
  const secure = new Map<string, string>();
  const plain = new Map<string, string>();
  const storage = createEncryptedSessionStorage({
    keys: {
      getItemAsync: async (key) => secure.get(key) ?? null,
      setItemAsync: async (key, value) => void secure.set(key, value),
      deleteItemAsync: async (key) => void secure.delete(key),
    },
    store: {
      getItem: async (key) => plain.get(key) ?? null,
      setItem: async (key, value) => void plain.set(key, value),
      removeItem: async (key) => void plain.delete(key),
    },
    randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),
  });
  return { secure, plain, storage };
}

describe('encrypted session storage', () => {
  it('writes: only a 256-bit key in SecureStore; the session, encrypted, in AsyncStorage', async () => {
    const { secure, plain, storage } = fakeStores();
    await storage.setItem(SESSION_KEY, SESSION);
    expect(secure.get(SESSION_KEY)).toMatch(/^[0-9a-f]{64}$/);
    const stored = plain.get(SESSION_KEY) ?? '';
    expect(stored).toMatch(/^[0-9a-f]+$/);
    expect(stored).not.toContain('refresh');
    expect(aesjs.utils.utf8.fromBytes(aesjs.utils.hex.toBytes(stored))).not.toContain('refresh-secret');
    // Each value in SecureStore stays far below its 2048-byte limit.
    expect(secure.get(SESSION_KEY)?.length).toBeLessThan(2048);
  });

  it('reads the session back; a new write uses a new key', async () => {
    const { secure, plain, storage } = fakeStores();
    await storage.setItem(SESSION_KEY, SESSION);
    const firstKey = secure.get(SESSION_KEY);
    const firstValue = plain.get(SESSION_KEY);
    expect(await storage.getItem(SESSION_KEY)).toBe(SESSION);

    await storage.setItem(SESSION_KEY, SESSION);
    expect(secure.get(SESSION_KEY)).not.toBe(firstKey);
    expect(plain.get(SESSION_KEY)).not.toBe(firstValue);
    expect(await storage.getItem(SESSION_KEY)).toBe(SESSION);
  });

  it('removes from both stores', async () => {
    const { secure, plain, storage } = fakeStores();
    await storage.setItem(SESSION_KEY, SESSION);
    await storage.removeItem(SESSION_KEY);
    expect(secure.size).toBe(0);
    expect(plain.size).toBe(0);
    expect(await storage.getItem(SESSION_KEY)).toBeNull();
  });

  it('without the key (app reinstalled) or with a key that does not match: no session, and both are cleared', async () => {
    const lostKey = fakeStores();
    await lostKey.storage.setItem(SESSION_KEY, SESSION);
    lostKey.secure.clear();
    expect(await lostKey.storage.getItem(SESSION_KEY)).toBeNull();
    expect(lostKey.plain.size).toBe(0);

    const wrongKey = fakeStores();
    await wrongKey.storage.setItem(SESSION_KEY, SESSION);
    wrongKey.secure.set(SESSION_KEY, '00'.repeat(32));
    expect(await wrongKey.storage.getItem(SESSION_KEY)).toBeNull();
    expect(wrongKey.secure.size).toBe(0);
    expect(wrongKey.plain.size).toBe(0);
  });

  it('keys with characters SecureStore refuses are made safe', async () => {
    const { secure, storage } = fakeStores();
    await storage.setItem('sb:project/auth token', SESSION);
    expect([...secure.keys()]).toEqual(['sb_project_auth_token']);
    expect(await storage.getItem('sb:project/auth token')).toBe(SESSION);
  });
});
