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
