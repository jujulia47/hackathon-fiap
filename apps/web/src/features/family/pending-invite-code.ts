// The invite code between the link and the form: /invite keeps it in this tab's sessionStorage
// while the person signs up or signs in, and /onboarding/invite takes it (reads and clears it).
// It never goes into another page's URL nor to the server (ADR-012, ADR-017).
import { normalizeInviteCode } from '@hackathon/core';

const KEY = 'hackathon.pendingInviteCode';
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    // Blocked storage (some private modes): the person types the code instead.
    return null;
  }
}

const notify = () => listeners.forEach((listener) => listener());

/** For useSyncExternalStore: called when this tab saves or clears the code. */
export function subscribePendingInviteCode(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The code waiting in this tab, normalized; null when there is none. */
export function readPendingInviteCode(): string | null {
  const value = storage()?.getItem(KEY);
  const code = value ? normalizeInviteCode(value) : '';
  return code ? code : null;
}

export function savePendingInviteCode(code: string) {
  const normalized = normalizeInviteCode(code);
  if (!normalized) return;
  try {
    storage()?.setItem(KEY, normalized);
  } catch {
    return;
  }
  notify();
}

export function clearPendingInviteCode() {
  if (storage()?.getItem(KEY) === null) return;
  storage()?.removeItem(KEY);
  notify();
}

/** Reads the code and clears it, so it is used once. */
export function takePendingInviteCode(): string | null {
  const code = readPendingInviteCode();
  clearPendingInviteCode();
  return code;
}
