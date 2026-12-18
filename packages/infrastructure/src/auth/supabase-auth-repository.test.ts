// Integration tests against the local Supabase (npx supabase start).
// The secret key is used only to remove the users created here.
import { randomUUID } from 'node:crypto';
import { AuthError, type AuthErrorCode } from '@hackathon/core';
import { createClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';
import { SupabaseAuthRepository } from './supabase-auth-repository';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name}. Run npx supabase start and fill supabase/.env.local.`);
  }
  return value;
}

const url = requireEnv('SUPABASE_URL');
const publishableKey = requireEnv('SUPABASE_PUBLISHABLE_KEY');
const secretKey = requireEnv('SUPABASE_SECRET_KEY');

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, secretKey, clientOptions);
const newRepository = () => new SupabaseAuthRepository(createClient(url, publishableKey, clientOptions));

const runId = randomUUID().slice(0, 8);
const email = `auth-repo-${runId}@example.test`;
const password = `test-${randomUUID()}`;
const createdUserIds: string[] = [];

async function expectAuthError(promise: Promise<unknown>, code: AuthErrorCode) {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(AuthError);
  expect((error as AuthError).code).toBe(code);
}

afterAll(async () => {
  for (const id of createdUserIds) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;
  }
});

describe('SupabaseAuthRepository', () => {
  it('signs up a new user', async () => {
    const repository = newRepository();
    const user = await repository.signUp({ email, password, displayName: 'Test guardian' });
    createdUserIds.push(user.id);

    expect(user).toEqual({ id: expect.any(String), email, displayName: 'Test guardian' });
    const { data } = await admin.auth.admin.getUserById(user.id);
    expect(data.user?.user_metadata.display_name).toBe('Test guardian');
  });

  it('signs in with the right password and returns the current user', async () => {
    const repository = newRepository();
    expect(await repository.getCurrentUser()).toBeNull();

    const user = await repository.signIn({ email, password });
    expect(user.email).toBe(email);
    expect(await repository.getCurrentUser()).toEqual(user);

    await repository.signOut();
    expect(await repository.getCurrentUser()).toBeNull();
  });

  it('rejects a wrong password with invalid_credentials', async () => {
    await expectAuthError(
      newRepository().signIn({ email, password: `${password}-wrong` }),
      'invalid_credentials',
    );
  });

  it('rejects an email already in use with email_taken', async () => {
    await expectAuthError(
      newRepository().signUp({ email, password, displayName: 'Someone else' }),
      'email_taken',
    );
  });

  it('rejects a password over 72 bytes with weak_password', async () => {
    await expectAuthError(
      newRepository().signUp({
        email: `auth-repo-long-${runId}@example.test`,
        password: 'a'.repeat(73),
        displayName: 'Long',
      }),
      'weak_password',
    );
  });

  it('rejects a password below the server minimum with weak_password', async () => {
    await expectAuthError(
      newRepository().signUp({
        email: `auth-repo-weak-${runId}@example.test`,
        password: 'short',
        displayName: 'Weak',
      }),
      'weak_password',
    );
  });
});
