// Composition for Server Components and Server Actions: the only server code that knows Supabase.
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import type { AuthRepository, FamilyRepository } from '@hackathon/core';
import {
  createSupabaseServerClient,
  SupabaseAuthRepository,
  SupabaseFamilyRepository,
} from '@hackathon/infrastructure';
import { supabaseSettings } from './env';

/** The repositories server code may use, all on one client (one session read). */
export interface ServerRepositories {
  auth: AuthRepository;
  family: FamilyRepository;
}

/**
 * Everything that uses it renders at request time. A Server Component that calls it stays inside <Suspense>.
 */
export async function createServerRepositories(): Promise<ServerRepositories> {
  // Request time only, before anything else. The Supabase client reads Date.now() to check the session
  // expiry, and in next dev the instant navigation check prerenders with cookies available, so
  // await cookies() alone does not stop the prerender. connection() does.
  await connection();
  const cookieStore = await cookies();
  const client = createSupabaseServerClient({
    ...supabaseSettings(),
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot set cookies. The proxy refreshes the session instead.
        }
      },
    },
  });
  return { auth: new SupabaseAuthRepository(client), family: new SupabaseFamilyRepository(client) };
}

/** Only the auth repository: the Server Actions of sign up, sign in and sign out. */
export async function createServerAuthRepository(): Promise<AuthRepository> {
  return (await createServerRepositories()).auth;
}
