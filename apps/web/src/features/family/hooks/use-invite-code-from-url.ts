'use client';

import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

/** The text after # in the address: the invite link puts the code there (B2-7). */
export function readInviteCodeFromHash(hash: string): string {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

/**
 * The invite code in the URL fragment, or ''. The fragment never reaches the server (so the code
 * stays out of its logs): the server renders '' and the browser fills the code after hydration.
 */
export function useInviteCodeFromUrl(): string {
  return useSyncExternalStore(subscribe, () => readInviteCodeFromHash(window.location.hash), () => '');
}
