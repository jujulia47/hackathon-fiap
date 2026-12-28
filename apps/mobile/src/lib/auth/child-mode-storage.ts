// "Usar como [filho]" kept on the phone (ADR-019): the child's mode must survive the app closing, or
// a child who closed the app would open it in the guardian's area. Only the child's id is kept, in
// the AsyncStorage: it is no secret (what protects the guardian's area is the biometrics or the
// password to leave, and the database, which checks the guardian's family on every action).
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ChildModeStore } from '@/lib/repositories/repositories';

const KEY = 'child-mode:child-id';

export interface CachedChildModeStore extends ChildModeStore {
  /** What was last loaded or set, without waiting (the repositories read it on every action). */
  current(): string | null;
}

export function createChildModeStore(storage: Pick<typeof AsyncStorage, 'getItem' | 'setItem' | 'removeItem'> = AsyncStorage): CachedChildModeStore {
  let cached: string | null = null;
  return {
    current: () => cached,
    async load() {
      cached = await storage.getItem(KEY);
      return cached;
    },
    async set(childId) {
      cached = childId;
      if (childId === null) await storage.removeItem(KEY);
      else await storage.setItem(KEY, childId);
    },
  };
}
