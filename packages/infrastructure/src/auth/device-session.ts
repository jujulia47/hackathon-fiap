import { fail, infrastructureError, ok, type RepositoryResult } from '@hackathon/core';
import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';

/**
 * The user of the session saved on this device, or null without one. A session the server refused
 * (the refresh token revoked, or the anonymous user deleted by the daily cleanup) is already removed
 * by supabase-js and counts as none. No network (a refresh that could not happen) is an
 * infrastructure error: the device may still have a good session.
 */
export async function currentUserId(client: SupabaseClient): RepositoryResult<string | null> {
  try {
    const { data, error } = await client.auth.getSession();
    if (error) return isAuthRetryableFetchError(error) ? fail(infrastructureError(error)) : ok(null);
    return ok(data.session?.user.id ?? null);
  } catch (cause) {
    return fail(infrastructureError(cause));
  }
}

/**
 * Forgets the session on this device only (scope local): supabase-js removes it from the storage
 * before asking the server to revoke the refresh token, so it works offline too. Never throws.
 */
export async function signOutHere(client: SupabaseClient): Promise<void> {
  try {
    await client.auth.signOut({ scope: 'local' });
  } catch {
    // The local session is already gone; the server side is best effort.
  }
}

/**
 * Turns the automatic token refresh on (app in the foreground) or off (background), as Supabase's
 * React Native guide asks: a timer in the background would not run reliably anyway.
 */
export function setSessionAutoRefresh(client: SupabaseClient, active: boolean): void {
  if (active) void client.auth.startAutoRefresh();
  else void client.auth.stopAutoRefresh();
}
