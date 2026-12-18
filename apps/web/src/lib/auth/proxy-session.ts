// Session refresh for the proxy, following the @supabase/ssr guide for Next.js.
import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient, refreshSession } from '@hackathon/infrastructure';
import { supabaseSettings } from './env';

export interface ProxySession {
  /** Response that carries refreshed auth cookies and their no-cache headers. */
  response: NextResponse;
  isSignedIn: boolean;
  /** Copies the refreshed cookies and headers to another response, such as a redirect. */
  applyTo(target: NextResponse): NextResponse;
}

export async function updateSession(request: NextRequest): Promise<ProxySession> {
  let response = NextResponse.next({ request });
  const pendingHeaders: Record<string, string> = {};

  const client = createSupabaseServerClient({
    ...supabaseSettings(),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        Object.assign(pendingHeaders, headers);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  // Must run right after creating the client: it refreshes an expired token.
  const claims = await refreshSession(client);

  return {
    response,
    isSignedIn: claims !== null,
    applyTo(target) {
      for (const cookie of response.cookies.getAll()) target.cookies.set(cookie);
      for (const [key, value] of Object.entries(pendingHeaders)) target.headers.set(key, value);
      return target;
    },
  };
}
