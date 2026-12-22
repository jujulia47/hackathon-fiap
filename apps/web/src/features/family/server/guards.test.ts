import { ok, type MyContext } from '@hackathon/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readSignedInContext, requireFamily, requireNoFamily } from './guards';

// redirect() ends the render by throwing; the mock throws too, with the path in the message.
const redirect = vi.hoisted(() =>
  vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT ${path}`);
  }),
);
const repositories = vi.hoisted(() => ({
  auth: { getCurrentUser: vi.fn() },
  family: { getMyContext: vi.fn() },
}));

vi.mock('next/navigation', () => ({ redirect }));
vi.mock('@/lib/auth/server', () => ({ createServerRepositories: async () => repositories }));

const USER = { id: 'u1', email: 'ana@example.test', displayName: 'Ana' };
const CONTEXT: MyContext = {
  profile: { id: 'p1', kind: 'guardian', displayName: 'Ana Souza', avatarColor: 'teal' },
  family: { id: 'f1', name: 'Família Souza', timezone: 'America/Sao_Paulo' },
  mode: null,
};

beforeEach(() => {
  redirect.mockClear();
  repositories.auth.getCurrentUser.mockResolvedValue(USER);
  repositories.family.getMyContext.mockReset();
});

describe('family guards', () => {
  it('without a user redirects to the login, before reading the context', async () => {
    repositories.auth.getCurrentUser.mockResolvedValue(null);
    await expect(readSignedInContext()).rejects.toThrow('NEXT_REDIRECT /login');
    expect(repositories.family.getMyContext).not.toHaveBeenCalled();
  });

  it('an infrastructure error goes to the error screen, not to the onboarding', async () => {
    repositories.family.getMyContext.mockResolvedValue({ ok: false, error: { kind: 'infrastructure', cause: 'offline' } });
    await expect(requireFamily()).rejects.toThrow('Could not read the context');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('requireFamily: without a family goes to the onboarding; with one returns the context', async () => {
    repositories.family.getMyContext.mockResolvedValue(ok(null));
    await expect(requireFamily()).rejects.toThrow('NEXT_REDIRECT /onboarding');

    repositories.family.getMyContext.mockResolvedValue(ok(CONTEXT));
    await expect(requireFamily()).resolves.toEqual(CONTEXT);
  });

  it('requireNoFamily: whoever already has a family goes to the dashboard', async () => {
    repositories.family.getMyContext.mockResolvedValue(ok(CONTEXT));
    await expect(requireNoFamily()).rejects.toThrow('NEXT_REDIRECT /dashboard');

    repositories.family.getMyContext.mockResolvedValue(ok(null));
    await expect(requireNoFamily()).resolves.toBeUndefined();
    expect(redirect).toHaveBeenCalledTimes(1);
  });
});
