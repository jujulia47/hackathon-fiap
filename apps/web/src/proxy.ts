// Runs before matched routes: refreshes the Supabase session and sends signed-out users away
// from protected routes. This is an optimistic check; each protected page checks the user again.
import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/auth/proxy-session';

// Everything else is public: /, /login, /signup and /invite (the invite link opens before the
// person has an account; the code stays after # and never reaches this proxy).
export const PROTECTED_PREFIXES = ['/dashboard', '/onboarding', '/children', '/family', '/tasks'];

export const isProtected = (pathname: string) =>
  PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

export async function proxy(request: NextRequest) {
  const session = await updateSession(request);

  if (!session.isSignedIn && isProtected(request.nextUrl.pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.search = '';
    return session.applyTo(NextResponse.redirect(loginUrl));
  }

  return session.response;
}

export const config = {
  // Every route except static files and images.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)'],
};
