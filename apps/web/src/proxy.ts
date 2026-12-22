// Runs before matched routes: refreshes the Supabase session and sends signed-out users away
// from protected routes. This is an optimistic check; each protected page checks the user again.
import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/auth/proxy-session';

// Every route needs a session, except this list. A route that does not exist yet (/confirmations,
// /calendar, /experiences, /alerts, /account) is born protected: making a screen public is the
// deliberate act, never the default.
// - / , /login and /signup: who has no account yet.
// - /invite: the invite link opens before the person has an account; the code stays after # and
//   never reaches this proxy.
// Static files never get here: the matcher below leaves them out.
export const PUBLIC_PATHS = ['/', '/login', '/signup', '/invite'];

/** True for a public path or one below it (/invite/x), except "/", which is public only by itself. */
export const isPublic = (pathname: string) =>
  PUBLIC_PATHS.some((path) => pathname === path || (path !== '/' && pathname.startsWith(`${path}/`)));

export const isProtected = (pathname: string) => !isPublic(pathname);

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
  // Every route except the static files: Next's assets, the favicon and any file with one of these
  // extensions (images, fonts, robots.txt, sitemap.xml, the web manifest).
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|txt|xml|webmanifest)$).*)'],
};
