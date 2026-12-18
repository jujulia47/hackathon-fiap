// Composition for Server Components and Server Actions: the only server code that knows Supabase.
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import type { AuthRepository } from '@hackathon/core';
import { createSupabaseServerClient, SupabaseAuthRepository } from '@hackathon/infrastructure';
import { supabaseSettings } from './env';

/**
 * Everything that uses it renders at request time. A Server Component that calls it stays inside <Suspense>.
 */
export async function createServerAuthRepository(): Promise<AuthRepository> {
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
  return new SupabaseAuthRepository(client);
}
