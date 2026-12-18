import { createServerClient, type CookieMethodsServer } from '@supabase/ssr';

export interface ServerClientOptions {
  url: string;
  /** The publishable (anon) key. Never the secret key. */
  key: string;
  /** Cookie adapter with getAll and setAll, built by the app from its request and response. */
  cookies: CookieMethodsServer;
}

/** Supabase client for server code (server components, route handlers, middleware). */
export function createSupabaseServerClient({ url, key, cookies }: ServerClientOptions) {
  return createServerClient(url, key, { cookies });
}
