// Shared setup for the integration tests. They run against the local Supabase
// (npx supabase start). The secret key is used only to prepare and remove data.
import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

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

/** Service role client: bypasses RLS, but not the grants. */
export const admin = createClient(url, secretKey, clientOptions);

export const PERMISSION_DENIED = '42501';

/**
 * No error expected. On failure the message shows the whole error (code, message with the name of
 * the violated constraint, details), not a truncated object.
 */
export function expectNoError(error: { code?: string; message?: string; details?: string | null; hint?: string | null } | null) {
  if (error) {
    throw new Error(`Unexpected error ${error.code}: ${error.message}${error.details ? ` | ${error.details}` : ''}${error.hint ? ` | ${error.hint}` : ''}`);
  }
}
export const CHECK_VIOLATION = '23514';
export const UNIQUE_VIOLATION = '23505';

/** Short id that keeps the rows of one run apart from the others. */
export const runId = randomUUID().slice(0, 8);
const password = `test-${randomUUID()}`;

const createdUserIds: string[] = [];
const createdFamilyIds: string[] = [];

export async function createUser(email: string): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  createdUserIds.push(data.user.id);
  return data.user.id;
}

export async function insertRow<T = { id: string }>(table: string, row: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin.from(table).insert(row).select().single();
  if (error) throw error;
  return data as T;
}

/** Registers a family created by a function (create_family), so cleanup removes it. */
export function trackFamily(familyId: string): void {
  createdFamilyIds.push(familyId);
}

export async function createFamilyRow(name: string): Promise<string> {
  const family = await insertRow('families', { name });
  createdFamilyIds.push(family.id);
  return family.id;
}

export interface TestProfile {
  profileId: string;
  email: string;
}

export async function createGuardian(familyId: string, label: string): Promise<TestProfile> {
  const email = `guardian-${label}-${runId}@example.test`;
  const userId = await createUser(email);
  const profile = await insertRow('profiles', {
    family_id: familyId,
    kind: 'guardian',
    user_id: userId,
    display_name: `Guardian ${label}`,
    avatar_color: 'gold',
  });
  return { profileId: profile.id, email };
}

/** A child profile linked to its own auth user, as the child sign-in will create it later. */
export async function createChild(
  familyId: string,
  label: string,
  mode: 'child' | 'teen' = 'child',
): Promise<TestProfile> {
  const email = `child-${label}-${runId}@example.test`;
  const userId = await createUser(email);
  const profile = await insertRow('profiles', {
    family_id: familyId,
    kind: 'child',
    user_id: userId,
    display_name: `Child ${label}`,
    avatar_color: 'forest',
  });
  await insertRow('child_details', {
    profile_id: profile.id,
    birth_month: '2017-03-01',
    mode,
    pin_hash: 'test-hash',
  });
  return { profileId: profile.id, email };
}

export async function signIn(email: string): Promise<SupabaseClient> {
  const client = createClient(url, publishableKey, clientOptions);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

export function anonClient(): SupabaseClient {
  return createClient(url, publishableKey, clientOptions);
}

/** A new anonymous Auth user, signed in: the child's phone before pairing. Cleanup removes it. */
export async function signInAnonymously(): Promise<{ client: SupabaseClient; userId: string }> {
  const client = createClient(url, publishableKey, clientOptions);
  const { data, error } = await client.auth.signInAnonymously();
  if (error) throw error;
  if (!data.user) throw new Error('No anonymous user');
  createdUserIds.push(data.user.id);
  return { client, userId: data.user.id };
}

/**
 * Every table and view the API exposes, with its columns, from PostgREST's own description of the
 * schema (read with the secret key, so nothing is hidden by grants).
 */
export async function exposedTables(): Promise<Record<string, string[]>> {
  const response = await fetch(`${url}/rest/v1/`, { headers: { apikey: secretKey, Accept: 'application/openapi+json' } });
  if (!response.ok) throw new Error(`OpenAPI: HTTP ${response.status}`);
  const spec = (await response.json()) as {
    paths: Record<string, unknown>;
    definitions: Record<string, { properties?: Record<string, unknown> }>;
  };
  const tables = Object.keys(spec.paths)
    .filter((path) => path !== '/' && !path.startsWith('/rpc/'))
    .map((path) => path.slice(1))
    .sort();
  return Object.fromEntries(tables.map((table) => [table, Object.keys(spec.definitions[table]?.properties ?? {})]));
}

/** Removes every family and user this test file created. Deleting a family cascades. */
export async function cleanup(): Promise<void> {
  if (createdFamilyIds.length > 0) {
    const { error } = await admin.from('families').delete().in('id', createdFamilyIds);
    if (error) throw error;
  }
  for (const userId of createdUserIds) {
    const { error } = await admin.auth.admin.deleteUser(userId);
    // The daily cleanup may have deleted an anonymous user already.
    if (error && error.status !== 404) throw error;
  }
}
