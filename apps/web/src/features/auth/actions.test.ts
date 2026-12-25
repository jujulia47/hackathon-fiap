import { ok, type MyContext } from '@hackathon/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { signInAction, signUpAction } from './actions';
import { initialSignInState, initialSignUpState } from './form-state';

// redirect() ends the action by throwing; the mock throws too, with the path in the message.
const redirect = vi.hoisted(() =>
  vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT ${path}`);
  }),
);
const auth = vi.hoisted(() => ({ signUp: vi.fn(), signIn: vi.fn() }));
const family = vi.hoisted(() => ({ getMyContext: vi.fn() }));

vi.mock('next/navigation', () => ({ redirect }));
vi.mock('@/lib/auth/server', () => ({
  createServerAuthRepository: async () => auth,
  createServerRepositories: async () => ({ family }),
}));

const CONTEXT: MyContext = {
  profile: { id: 'p1', kind: 'guardian', displayName: 'Ana Souza', avatarColor: 'teal' },
  family: { id: 'f1', name: 'Família Souza', timezone: 'America/Sao_Paulo' },
  mode: null,
};

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

const SIGN_UP = form({
  name: 'Ana Souza',
  email: 'ana@example.test',
  password: 'uma frase longa de senha',
  passwordConfirmation: 'uma frase longa de senha',
});
const SIGN_IN = form({ email: 'ana@example.test', password: 'qualquer' });
const EMPTY_SIGN_UP = initialSignUpState;
const EMPTY_SIGN_IN = initialSignInState;

beforeEach(() => {
  vi.clearAllMocks();
  auth.signUp.mockResolvedValue(undefined);
  auth.signIn.mockResolvedValue(undefined);
});

// B3-6, item 0: a redirect chain through /dashboard (which sends a user without a family to the
// onboarding) left the onboarding's page in the client router under the /dashboard address. Each
// action now sends the person straight to where they belong.
describe('where the auth actions send the person', () => {
  it('a new account goes straight to the onboarding, not through /dashboard', async () => {
    await expect(signUpAction(EMPTY_SIGN_UP, SIGN_UP)).rejects.toThrow('NEXT_REDIRECT /onboarding');
    expect(redirect).toHaveBeenCalledTimes(1);
  });

  it('signing in without a family goes to the onboarding', async () => {
    family.getMyContext.mockResolvedValue(ok(null));
    await expect(signInAction(EMPTY_SIGN_IN, SIGN_IN)).rejects.toThrow('NEXT_REDIRECT /onboarding');
  });

  it('signing in with a family goes to the dashboard', async () => {
    family.getMyContext.mockResolvedValue(ok(CONTEXT));
    await expect(signInAction(EMPTY_SIGN_IN, SIGN_IN)).rejects.toThrow('NEXT_REDIRECT /dashboard');
  });

  it("when the context can't be read, the dashboard, whose guard decides", async () => {
    family.getMyContext.mockResolvedValue({ ok: false, error: { kind: 'infrastructure', cause: 'offline' } });
    await expect(signInAction(EMPTY_SIGN_IN, SIGN_IN)).rejects.toThrow('NEXT_REDIRECT /dashboard');
  });
});
