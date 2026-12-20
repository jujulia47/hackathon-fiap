// Integration tests for row level security of families, profiles and child details.
// They run against the local Supabase (npx supabase start).
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PERMISSION_DENIED,
  admin,
  cleanup,
  createChild,
  createFamilyRow,
  createGuardian,
  signIn,
} from './support';

interface TestFamily {
  familyId: string;
  guardianProfileId: string;
  childProfileId: string;
  guardianEmail: string;
  childEmail: string;
}

async function createFamily(label: string): Promise<TestFamily> {
  const familyId = await createFamilyRow(`Test family ${label}`);
  const guardian = await createGuardian(familyId, label);
  const child = await createChild(familyId, label);
  return {
    familyId,
    guardianProfileId: guardian.profileId,
    childProfileId: child.profileId,
    guardianEmail: guardian.email,
    childEmail: child.email,
  };
}

let familyA: TestFamily;
let familyB: TestFamily;
let guardianA: SupabaseClient;

beforeAll(async () => {
  familyA = await createFamily('a');
  familyB = await createFamily('b');
  guardianA = await signIn(familyA.guardianEmail);
});

afterAll(cleanup);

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
