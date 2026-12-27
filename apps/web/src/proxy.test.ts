import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/proxy-session', () => ({ updateSession: vi.fn() }));

const { config, isProtected } = await import('./proxy');

describe('proxy routes: protected unless listed as public', () => {
  it('leaves the public list open: /, the auth pages and /invite', () => {
    for (const path of ['/', '/login', '/signup', '/invite']) {
      expect(isProtected(path), path).toBe(false);
    }
  });

  it('protects the routes that exist', () => {
    for (const path of ['/dashboard', '/onboarding', '/onboarding/invite', '/children', '/children/abc', '/family', '/tasks', '/tasks/new', '/confirmations', '/alerts']) {
      expect(isProtected(path), path).toBe(true);
    }
  });

  it('protects the routes that do not exist yet, and any unknown one', () => {
    for (const path of ['/confirmations', '/calendar', '/experiences', '/alerts', '/account', '/qualquer-coisa']) {
      expect(isProtected(path), path).toBe(true);
    }
  });

  it('a public name does not open what only starts like it', () => {
    for (const path of ['/loginx', '/invites', '/signup-admin', '/dashboard/login']) {
      expect(isProtected(path), path).toBe(true);
    }
  });

  it('static files never reach the proxy', () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    for (const path of ['/_next/static/chunks/app.js', '/favicon.ico', '/logo.svg', '/fonts/inter.woff2', '/robots.txt']) {
      expect(matcher.test(path), path).toBe(false);
    }
    for (const path of ['/dashboard', '/confirmations', '/']) {
      expect(matcher.test(path), path).toBe(true);
    }
  });
});
