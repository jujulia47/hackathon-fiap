import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/proxy-session', () => ({ updateSession: vi.fn() }));

const { isProtected } = await import('./proxy');

describe('proxy routes', () => {
  it('protects the guardians area', () => {
    for (const path of ['/dashboard', '/onboarding/invite', '/children/abc', '/family', '/tasks', '/tasks/abc']) {
      expect(isProtected(path), path).toBe(true);
    }
  });

  it('leaves /invite and the auth pages public', () => {
    for (const path of ['/', '/invite', '/login', '/signup', '/familyx']) {
      expect(isProtected(path), path).toBe(false);
    }
  });
});
