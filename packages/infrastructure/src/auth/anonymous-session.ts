import type { SupabaseClient } from '@supabase/supabase-js';
import { AuthError } from '@hackathon/core';
import { toAuthError } from './supabase-auth-repository';

/**
 * Signs the client in as a new anonymous user: the first step of the child's phone, before
 * pairDevice (ADR-018). The session stays in the client's storage (SecureStore on the phone). Rejects
 * with AuthError (rate_limited when the address created too many anonymous users this hour).
 */
export async function signInAnonymously(client: SupabaseClient): Promise<{ userId: string }> {
  const { data, error } = await client.auth.signInAnonymously();
  if (error) throw toAuthError(error);
  if (!data.user) throw new AuthError('unknown');
  return { userId: data.user.id };
}
