// The session's storage on the phone, as Supabase documents for React Native with sensitive data:
// the session (access and refresh tokens, a few KB) is larger than what SecureStore holds (2048 bytes),
// so it is encrypted with AES-256 (aes-js, CTR mode) and kept in AsyncStorage; only the 256-bit key,
// new on every write, goes to SecureStore (Keychain on iOS, Keystore on Android).
import type { SessionStorage } from '@hackathon/infrastructure';
import * as aesjs from 'aes-js';

/** The part of expo-secure-store used here (the tests pass an in-memory one). */
export interface KeyStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

/** The part of AsyncStorage used here. */
export interface PlainStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface EncryptedSessionStorageOptions {
  keys: KeyStore;
  store: PlainStore;
  /** Cryptographically random bytes (crypto.getRandomValues). */
  randomBytes: (length: number) => Uint8Array;
}

const KEY_BYTES = 32;

/** Only letters, digits, ".", "-" and "_" are valid SecureStore keys. */
const secureKey = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');

// One key per write, so CTR never reuses a key with the same counter.
const cipher = (key: Uint8Array) => new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(1));

export function createEncryptedSessionStorage({ keys, store, randomBytes }: EncryptedSessionStorageOptions): SessionStorage {
  const removeItem = async (key: string) => {
    await store.removeItem(key);
    await keys.deleteItemAsync(secureKey(key));
  };

  return {
    async getItem(key) {
      const encrypted = await store.getItem(key);
      if (encrypted === null) return null;
      const hexKey = await keys.getItemAsync(secureKey(key));
      if (hexKey === null) {
        // The key is gone (app reinstalled, keychain reset): the session cannot be read.
        await removeItem(key);
        return null;
      }
      try {
        const bytes = cipher(aesjs.utils.hex.toBytes(hexKey)).decrypt(aesjs.utils.hex.toBytes(encrypted));
        const value = aesjs.utils.utf8.fromBytes(bytes);
        // The session is JSON: anything else means the key and the value do not match.
        JSON.parse(value);
        return value;
      } catch {
        await removeItem(key);
        return null;
      }
    },
    async setItem(key, value) {
      const encryptionKey = randomBytes(KEY_BYTES);
      const encrypted = cipher(encryptionKey).encrypt(aesjs.utils.utf8.toBytes(value));
      await keys.setItemAsync(secureKey(key), aesjs.utils.hex.fromBytes(encryptionKey));
      await store.setItem(key, aesjs.utils.hex.fromBytes(encrypted));
    },
    removeItem,
  };
}
