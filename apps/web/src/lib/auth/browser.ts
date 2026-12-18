// Composition for Client Components. Not used yet: sign up, sign in and sign out run as Server Actions.
import type { AuthRepository } from '@hackathon/core';
import { createSupabaseBrowserClient, SupabaseAuthRepository } from '@hackathon/infrastructure';
import { supabaseSettings } from './env';

export function createBrowserAuthRepository(): AuthRepository {
  return new SupabaseAuthRepository(createSupabaseBrowserClient(supabaseSettings()));
}
