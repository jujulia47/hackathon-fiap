import { createBrowserClient, type CookieMethodsBrowser } from '@supabase/ssr';
import type { Database } from './database.types';

export interface BrowserClientOptions {
  url: string;
  /** The publishable (anon) key. Never the secret key. */
  key: string;
  /** Cookie adapter. Leave it out to use document.cookie. */
  cookies?: CookieMethodsBrowser;
}

/** Supabase client for code that runs in the browser. The app passes url and key. */
export function createSupabaseBrowserClient({ url, key, cookies }: BrowserClientOptions) {
  return createBrowserClient<Database>(url, key, cookies ? { cookies } : undefined);
}
