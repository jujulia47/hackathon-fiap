import { AuthError } from '@hackathon/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { toAuthError } from './supabase-auth-repository';

export interface PasswordCheckSettings {
  url: string;
  /** The publishable key. Never the secret key. */
  key: string;
}

/**
 * Checks the password of the user signed in on this client, without touching its session (ADR-019:
 * leaving "Usar como [filho]" on the guardian's phone). Supabase Auth has no "check password" call,
 * so a second client with no storage signs in with the user's email and the password, compares the
 * user, and ends that new session right away (scope local: only that one). The phone's own session,
 * its tokens and its storage stay as they were.
 *
 * Rejects with AuthError: invalid_credentials (wrong password, or no signed-in user with an email),
 * rate_limited (Supabase's limit on sign-ins, the same as the login), unknown.
 */
export async function checkPassword(client: SupabaseClient, settings: PasswordCheckSettings, password: string): Promise<void> {
  const { data, error } = await client.auth.getSession();
  if (error) throw toAuthError(error);
  const user = data.session?.user;
  if (!user?.email || !password) throw new AuthError('invalid_credentials');

  const check = createClient(settings.url, settings.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const signIn = await check.auth.signInWithPassword({ email: user.email, password });
  if (signIn.error) throw toAuthError(signIn.error);
  try {
    if (signIn.data.user.id !== user.id) throw new AuthError('invalid_credentials');
  } finally {
    await check.auth.signOut({ scope: 'local' }).catch(() => {
      // The check's session is in memory only; ending it on the server is best effort.
    });
  }
}
