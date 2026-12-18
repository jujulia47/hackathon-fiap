import type { SupabaseClient } from '@supabase/supabase-js';

export interface SessionClaims {
  userId: string;
}

/**
 * Refreshes the session if needed and returns the verified claims, or null without a session.
 * Meant for request middleware (the Next.js proxy): call it right after creating the server client,
 * so refreshed tokens are written back through the cookie adapter. Never throws.
 */
export async function refreshSession(client: SupabaseClient): Promise<SessionClaims | null> {
  try {
    const { data, error } = await client.auth.getClaims();
    if (error || !data?.claims.sub) return null;
    return { userId: data.claims.sub };
  } catch {
    return null;
  }
}
