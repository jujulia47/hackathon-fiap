// Shared setup for the repository tests. They run against the local Supabase (npx supabase start).
// The secret key only prepares and removes data; the repositories always use a signed-in user.
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { expect } from 'vitest';
import type { RepositoryError, Result } from '@hackathon/core';
import type { DatabaseClient } from './client';
import type { Database } from './database.types';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}. Run npx supabase start and fill supabase/.env.local.`);
  return value;
}

export const url = requireEnv('SUPABASE_URL');
export const publishableKey = requireEnv('SUPABASE_PUBLISHABLE_KEY');
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };

export const admin = createClient<Database>(url, requireEnv('SUPABASE_SECRET_KEY'), clientOptions);

const runId = randomUUID().slice(0, 8);
/** The password of every user signedInClient creates (the tests of the password check use it). */
export const password = `test-${randomUUID()}`;
const userIds: string[] = [];
const familyIds: string[] = [];
let userCount = 0;

/** A new user with no profile, signed in: the client a repository receives in the app. */
export async function signedInClient(label: string): Promise<{ client: DatabaseClient; userId: string }> {
  userCount += 1;
  const email = `repo-${label}-${userCount}-${runId}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  userIds.push(data.user.id);
  const client = createClient<Database>(url, publishableKey, clientOptions);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  return { client, userId: data.user.id };
}

/** A client with no session yet, as the child's phone starts: signInAnonymously signs it in. */
export function newPhoneClient(): DatabaseClient {
  return createClient<Database>(url, publishableKey, clientOptions);
}

/** Registers a user created through the API (an anonymous phone), so cleanup removes it. */
export function trackUser(userId: string): void {
  userIds.push(userId);
}

export function trackFamily(familyId: string): void {
  familyIds.push(familyId);
}

export async function cleanup(): Promise<void> {
  if (familyIds.length > 0) {
    const { error } = await admin.from('families').delete().in('id', familyIds);
    if (error) throw error;
  }
  for (const id of userIds) {
    const { error } = await admin.auth.admin.deleteUser(id);
    // The daily cleanup may have deleted an anonymous user already.
    if (error && error.status !== 404) throw error;
  }
}

/** The value of an ok result; fails the test otherwise. */
export function expectOk<T>(result: Result<T, RepositoryError>): T {
  if (!result.ok) expect.fail(`Expected ok, got ${JSON.stringify(result.error)}`);
  return result.value;
}

/** The error of a failed result; fails the test otherwise. */
export function expectFail<T>(result: Result<T, RepositoryError>): RepositoryError {
  if (result.ok) expect.fail(`Expected an error, got ${JSON.stringify(result.value)}`);
  return result.error;
}

/** First day of the month, `years` years ago (in UTC; enough for the age checks). */
export function birthMonthYearsAgo(years: number): string {
  const now = new Date();
  return `${now.getUTCFullYear() - years}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;
}

/**
 * Waits until Realtime delivers changes. Right after npx supabase db reset the Realtime container
 * answers "subscribed" before it reads the database's changes, and the first changes are lost, not
 * late. This listens to the tasks the client can read and repeats change() until one arrives, so
 * the tests that follow measure who receives a change, not how long the container takes to start.
 */
export async function warmUpRealtime(client: DatabaseClient, change: () => Promise<unknown>, timeoutMs = 60_000): Promise<void> {
  let heard = false;
  const channel = client.channel(`warm-up:${runId}`).on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => {
    heard = true;
  });
  await new Promise<void>((resolve, reject) =>
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') resolve();
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reject(new Error(`warm-up channel ${status}`));
    }),
  );
  const deadline = Date.now() + timeoutMs;
  try {
    while (!heard) {
      if (Date.now() > deadline) throw new Error(`Realtime delivered nothing in ${timeoutMs}ms`);
      await change();
      for (let waited = 0; waited < 2_000 && !heard; waited += 100) await new Promise((resolve) => setTimeout(resolve, 100));
    }
  } finally {
    await client.removeChannel(channel);
  }
}
