// The real storages of the phone for the encrypted session (see encrypted-session-storage.ts).
import 'react-native-get-random-values';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { createEncryptedSessionStorage } from '@/lib/auth/encrypted-session-storage';

// Readable only with the phone unlocked, and never copied to another phone by a backup: the pairing
// is of this phone.
const KEY_OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const sessionStorage = createEncryptedSessionStorage({
  keys: {
    getItemAsync: (key) => SecureStore.getItemAsync(key, KEY_OPTIONS),
    setItemAsync: (key, value) => SecureStore.setItemAsync(key, value, KEY_OPTIONS),
    deleteItemAsync: (key) => SecureStore.deleteItemAsync(key, KEY_OPTIONS),
  },
  store: AsyncStorage,
  randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),
});
