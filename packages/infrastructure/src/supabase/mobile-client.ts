import { createClient } from '@supabase/supabase-js';
import type { DatabaseClient } from './client';
import type { Database } from './database.types';

/**
 * Where the phone keeps its session. The mobile app gives an encrypted storage: the session is larger
 * than what the system's secure storage holds, so only its key goes there (see the mobile app).
 */
export interface SessionStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface MobileClientOptions {
  url: string;
  /** The publishable key. Never the secret key. */
  key: string;
  storage: SessionStorage;
}

/**
 * Supabase client for the phone (React Native), with the options of Supabase's React Native guide:
 * the session persists in the given storage, the token refreshes on its own (the app pauses that in
 * the background with setSessionAutoRefresh), and no session is read from a URL (no OAuth here).
 */
export function createSupabaseMobileClient({ url, key, storage }: MobileClientOptions): DatabaseClient {
  return createClient<Database>(url, key, {
    auth: { storage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  });
}

/** Where the session of a memory-only client says it lives (no storage is ever touched with it). */
export const MEMORY_SESSION_KEY = 'sb-memory-session';

/**
 * A second Supabase client for the phone that never persists its session (B5-0, ADR-019): the
 * parents' area on the child's paired phone. The session lives in this client's memory only (no
 * AsyncStorage, no SecureStore), so the child's client, its session and its storage stay as they
 * were, and closing the app ends it. Its own storage key, so the two clients never share a lock or a
 * key. The token refreshes on its own while it lives.
 */
export function createSupabaseMemoryClient({ url, key }: Omit<MobileClientOptions, 'storage'>): DatabaseClient {
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false, storageKey: MEMORY_SESSION_KEY },
  });
}
