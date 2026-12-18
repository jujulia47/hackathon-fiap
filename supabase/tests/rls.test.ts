// Integration tests for row level security. They run against the local Supabase
// (npx supabase start). The secret key is used only to prepare and remove data.
import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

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

const PERMISSION_DENIED = '42501';
const runId = randomUUID().slice(0, 8);
const password = `test-${randomUUID()}`;

interface TestFamily {
  familyId: string;
  guardianProfileId: string;
  childProfileId: string;
  guardianEmail: string;
  childEmail: string;
}

const createdUserIds: string[] = [];
const createdFamilyIds: string[] = [];

async function createUser(email: string): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  createdUserIds.push(data.user.id);
  return data.user.id;
}

async function insertRow<T>(table: string, row: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin.from(table).insert(row).select().single();
  if (error) throw error;
  return data as T;
}

async function createFamily(label: string): Promise<TestFamily> {
  const guardianEmail = `guardian-${label}-${runId}@example.test`;
  const guardianUserId = await createUser(guardianEmail);
  const childEmail = `child-${label}-${runId}@example.test`;
  const childUserId = await createUser(childEmail);

  const family = await insertRow<{ id: string }>('families', { name: `Test family ${label}` });
  createdFamilyIds.push(family.id);

  const guardian = await insertRow<{ id: string }>('profiles', {
    family_id: family.id,
    kind: 'guardian',
    user_id: guardianUserId,
    display_name: `Guardian ${label}`,
    avatar_color: 'gold',
  });
  const child = await insertRow<{ id: string }>('profiles', {
    family_id: family.id,
    kind: 'child',
    user_id: childUserId,
    display_name: `Child ${label}`,
    avatar_color: 'forest',
  });
  await insertRow('child_details', {
    profile_id: child.id,
    birth_month: '2017-03-01',
    mode: 'child',
    pin_hash: 'test-hash',
  });

  return {
    familyId: family.id,
    guardianProfileId: guardian.id,
    childProfileId: child.id,
    guardianEmail,
    childEmail,
  };
}

async function signIn(email: string): Promise<SupabaseClient> {
  const client = createClient(url, publishableKey, clientOptions);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

let familyA: TestFamily;
let familyB: TestFamily;
let guardianA: SupabaseClient;

beforeAll(async () => {
  familyA = await createFamily('a');
  familyB = await createFamily('b');
  guardianA = await signIn(familyA.guardianEmail);
});

afterAll(async () => {
  // Deleting a family cascades to its profiles and child details.
  if (createdFamilyIds.length > 0) {
    const { error } = await admin.from('families').delete().in('id', createdFamilyIds);
    if (error) throw error;
  }
  for (const userId of createdUserIds) {
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) throw error;
  }
});

describe('guardian reads their own family', () => {
  it('reads the family', async () => {
    const { data, error } = await guardianA.from('families').select('id, name');
    expect(error).toBeNull();
    expect(data).toEqual([{ id: familyA.familyId, name: 'Test family a' }]);
  });

  it('reads the profiles of the family', async () => {
    const { data, error } = await guardianA.from('profiles').select('id, family_id');
    expect(error).toBeNull();
    expect(data?.map((profile) => profile.id).sort()).toEqual(
      [familyA.guardianProfileId, familyA.childProfileId].sort(),
    );
    expect(data?.every((profile) => profile.family_id === familyA.familyId)).toBe(true);
  });

  it('reads the child details of the family, without the PIN hash', async () => {
    const { data, error } = await guardianA.from('child_details').select('profile_id, mode');
    expect(error).toBeNull();
    expect(data).toEqual([{ profile_id: familyA.childProfileId, mode: 'child' }]);

    const pin = await guardianA.from('child_details').select('pin_hash');
    expect(pin.error?.code).toBe(PERMISSION_DENIED);
  });
});

describe('guardian does not see another family', () => {
  it('sees no row of family B in families', async () => {
    const { data, error } = await guardianA
      .from('families')
      .select('id')
      .eq('id', familyB.familyId);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('sees no row of family B in profiles', async () => {
    const { data, error } = await guardianA
      .from('profiles')
      .select('id')
      .eq('family_id', familyB.familyId);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('sees no row of family B in child_details', async () => {
    const { data, error } = await guardianA
      .from('child_details')
      .select('profile_id')
      .eq('profile_id', familyB.childProfileId);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});

describe('guardian cannot write directly', () => {
  it('cannot insert a family', async () => {
    const { error } = await guardianA.from('families').insert({ name: 'Intruder family' });
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it('cannot update child_details', async () => {
    const { error } = await guardianA
      .from('child_details')
      .update({ auto_release_confirmation: true })
      .eq('profile_id', familyA.childProfileId);
    expect(error?.code).toBe(PERMISSION_DENIED);

    const { data } = await admin
      .from('child_details')
      .select('auto_release_confirmation')
      .eq('profile_id', familyA.childProfileId)
      .single();
    expect(data?.auto_release_confirmation).toBe(false);
  });

  it('updates only the display fields of their own profile', async () => {
    const renamed = await guardianA
      .from('profiles')
      .update({ display_name: 'Renamed guardian' })
      .eq('id', familyA.guardianProfileId)
      .select('display_name');
    expect(renamed.error).toBeNull();
    expect(renamed.data).toEqual([{ display_name: 'Renamed guardian' }]);

    const moved = await guardianA
      .from('profiles')
      .update({ family_id: familyB.familyId })
      .eq('id', familyA.guardianProfileId);
    expect(moved.error?.code).toBe(PERMISSION_DENIED);
  });
});

describe('child cannot write directly', () => {
  it('cannot change their own display_name', async () => {
    const childA = await signIn(familyA.childEmail);
    const { data, error } = await childA
      .from('profiles')
      .update({ display_name: 'Renamed child' })
      .eq('id', familyA.childProfileId)
      .select('display_name');
    // RLS hides the row from the update: no error, no row changed.
    expect(error).toBeNull();
    expect(data).toEqual([]);

    const stored = await admin
      .from('profiles')
      .select('display_name')
      .eq('id', familyA.childProfileId)
      .single();
    expect(stored.data?.display_name).toBe('Child a');
  });
});

describe('schema rules', () => {
  it('rejects child_details for a guardian profile', async () => {
    const { error } = await admin.from('child_details').insert({
      profile_id: familyA.guardianProfileId,
      birth_month: '1990-01-01',
      mode: 'teen',
    });
    expect(error?.code).toBe('23514');
  });
});
