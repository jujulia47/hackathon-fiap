import { ok, type MyContext } from '@hackathon/core';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '@/messages/pt-BR';
import { Dashboard, FIRST_ACCESS_PATH } from './dashboard';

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

vi.mock('next/navigation', () => ({ redirect, usePathname: () => '/dashboard' }));
vi.mock('@/lib/auth/server', () => ({ createServerRepositories: async () => repositories }));
vi.mock('@/features/auth/actions', () => ({ signOutAction: vi.fn() }));

const USER = { id: 'u1', email: 'ana@example.test', displayName: 'Ana' };
const CONTEXT: MyContext = {
  profile: { id: 'p1', kind: 'guardian', displayName: 'Ana Souza', avatarColor: 'teal' },
  family: { id: 'f1', name: 'Família Souza', timezone: 'America/Sao_Paulo' },
  mode: null,
};

beforeEach(() => {
  redirect.mockClear();
  repositories.auth.getCurrentUser.mockResolvedValue(USER);
});

describe('Dashboard', () => {
  it('without a context (no profile yet) redirects to the first access', async () => {
    repositories.family.getMyContext.mockResolvedValue(ok(null));
    await expect(Dashboard()).rejects.toThrow(`NEXT_REDIRECT ${FIRST_ACCESS_PATH}`);
    expect(redirect).toHaveBeenCalledWith('/primeiro-acesso');
  });

  it('without a user redirects to the login, before reading the context', async () => {
    repositories.auth.getCurrentUser.mockResolvedValue(null);
    repositories.family.getMyContext.mockClear();
    await expect(Dashboard()).rejects.toThrow('NEXT_REDIRECT /login');
    expect(repositories.family.getMyContext).not.toHaveBeenCalled();
  });

  it('an infrastructure error goes to the error screen, not to the first access', async () => {
    repositories.family.getMyContext.mockResolvedValue({ ok: false, error: { kind: 'infrastructure', cause: 'offline' } });
    await expect(Dashboard()).rejects.toThrow('Could not read the context');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('with a context shows the family and greets the guardian by the profile name', async () => {
    repositories.family.getMyContext.mockResolvedValue(ok(CONTEXT));
    render(await Dashboard());
    expect(screen.getByRole('heading', { level: 1, name: messages.dashboard.greeting('Ana Souza') })).toBeInTheDocument();
    expect(screen.getByText('Família Souza')).toBeInTheDocument();
    expect(redirect).not.toHaveBeenCalled();
  });
});
