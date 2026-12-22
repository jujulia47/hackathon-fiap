// Integration tests for the first access, the family, children and the guardian's own profile.
// They run against the local Supabase.
import { AVATAR_COLORS } from '@hackathon/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { act, call, expectRuleError } from './occurrence-fixtures';
import {
  CHECK_VIOLATION,
  PERMISSION_DENIED,
  admin,
  anonClient,
  cleanup,
  createChild,
  createUser,
  runId,
  signIn,
  trackFamily,
  type TestProfile,
} from './support';

const TIMEZONE = 'America/Sao_Paulo';

interface Context {
  profile: { id: string; kind: string; display_name: string; avatar_color: string };
  family: { id: string; name: string; timezone: string };
  mode: string | null;
}

interface Profile {
  id: string;
  family_id: string;
  kind: string;
  user_id: string | null;
  display_name: string;
  avatar_color: string;
}

/** First day of the month n months before the current month, in the families' timezone. */
function monthsAgo(months: number): string {
  const [year, month] = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit' })
    .format(new Date())
    .split('-')
    .map(Number) as [number, number];
  const total = year * 12 + (month - 1) - months;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}-01`;
}

const yearsAgo = (years: number) => monthsAgo(years * 12);

/** A user with no profile yet, signed in. */
async function newUser(label: string): Promise<SupabaseClient> {
  const email = `first-access-${label}-${runId}@example.test`;
  await createUser(email);
  return signIn(email);
}

async function createFamily(client: SupabaseClient, args: Record<string, unknown> = {}): Promise<Context> {
  const context = await act<Context>(client, 'create_family', {
    family_name: 'Família Souza',
    display_name: 'Marina',
    avatar_color: 'teal',
    ...args,
  });
  trackFamily(context.family.id);
  return context;
}

const childArgs = (fields: Record<string, unknown> = {}) => ({
  display_name: 'Ana',
  birth_month: yearsAgo(8),
  mode: 'child',
  avatar_color: 'rose',
  ...fields,
});

async function auditOf(entityId: string) {
  const { data, error } = await admin
    .from('audit_log')
    .select('action, entity, actor_id, before, after')
    .eq('entity_id', entityId)
    .order('created_at');
  if (error) throw error;
  return data;
}

async function skillKeysOf(childId: string) {
  const { data, error } = await admin
    .from('child_skills')
    .select('active, level, skills(key)')
    .eq('child_id', childId);
  if (error) throw error;
  return data as unknown as { active: boolean; level: string; skills: { key: string } }[];
}

let guardian: SupabaseClient;
let context: Context;
let otherGuardian: SupabaseClient;
let pairedChild: TestProfile;
let pairedChildClient: SupabaseClient;

beforeAll(async () => {
  guardian = await newUser('main');
  context = await createFamily(guardian);
  otherGuardian = await newUser('other');
  await createFamily(otherGuardian, { family_name: 'Família Lima', display_name: 'Rui' });
  // A child that already has a user, as the pairing (block 3) will leave it.
  pairedChild = await createChild(context.family.id, 'paired', 'teen');
  pairedChildClient = await signIn(pairedChild.email);
});

afterAll(cleanup);

describe('first access', () => {
  it('get_my_context is null, create_family creates the family and the guardian, then the context has both', async () => {
    const client = await newUser('first');
    expect(await act<Context | null>(client, 'get_my_context')).toBeNull();

    const created = await createFamily(client, { family_name: 'Família Reis', display_name: 'Clara Reis' });
    expect(created).toEqual({
      profile: { id: expect.any(String), kind: 'guardian', display_name: 'Clara Reis', avatar_color: 'teal' },
      family: { id: expect.any(String), name: 'Família Reis', timezone: TIMEZONE },
      mode: null,
    });
    expect(await act<Context>(client, 'get_my_context')).toEqual(created);

    const { data: profile } = await admin.from('profiles').select('user_id').eq('id', created.profile.id).single();
    const { data: user } = await client.auth.getUser();
    expect(profile?.user_id).toBe(user.user?.id);

    const familyAudit = await auditOf(created.family.id);
    expect(familyAudit).toEqual([
      expect.objectContaining({ action: 'create_family', entity: 'family', actor_id: created.profile.id, before: null }),
    ]);
    expect(await auditOf(created.profile.id)).toEqual([
      expect.objectContaining({ action: 'create_family', entity: 'profile', actor_id: created.profile.id }),
    ]);
  });

  it('accepts another valid timezone', async () => {
    const client = await newUser('lisbon');
    const created = await createFamily(client, { timezone: 'Europe/Lisbon' });
    expect(created.family.timezone).toBe('Europe/Lisbon');
  });

  it('create_family a second time is invalid_transition', async () => {
    const { error } = await call(guardian, 'create_family', {
      family_name: 'Outra',
      display_name: 'Marina',
      avatar_color: 'teal',
    });
    expectRuleError(error, 'invalid_transition');
  });

  it('a timezone that does not exist is invalid_input, and nothing is created', async () => {
    const client = await newUser('bad-timezone');
    const { error } = await call(client, 'create_family', {
      family_name: 'Família X',
      display_name: 'Leo',
      avatar_color: 'gold',
      timezone: 'America/Atlantida',
    });
    expectRuleError(error, 'invalid_input');
    expect(await act<Context | null>(client, 'get_my_context')).toBeNull();
  });

  it.each([
    ['an empty family name', { family_name: '' }],
    ['a family name with 61 characters', { family_name: 'F'.repeat(61) }],
    ['a family name with a space at the end', { family_name: 'Família ' }],
    ['a person name with 41 characters', { display_name: 'M'.repeat(41) }],
    ['a person name with a space at the start', { display_name: ' Marina' }],
    ['a color outside the palette', { avatar_color: 'primary' }],
  ])('refuses %s', async (_case, fields) => {
    const client = await newUser(`invalid-${Math.random().toString(36).slice(2, 8)}`);
    const { error } = await call(client, 'create_family', {
      family_name: 'Família Souza',
      display_name: 'Marina',
      avatar_color: 'teal',
      ...fields,
    });
    expectRuleError(error, 'invalid_input');
  });

  it('accepts the limits: family name with 60 and person name with 40 characters', async () => {
    const client = await newUser('limits');
    const created = await createFamily(client, { family_name: 'F'.repeat(60), display_name: 'M'.repeat(40) });
    expect(created.family.name).toHaveLength(60);
  });

  it('anon cannot call the functions', async () => {
    const { error } = await call(anonClient(), 'create_family', {
      family_name: 'Família',
      display_name: 'Ana',
      avatar_color: 'teal',
    });
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});

describe('get_my_context for a child', () => {
  it('has the mode', async () => {
    const childContext = await act<Context>(pairedChildClient, 'get_my_context');
    expect(childContext.profile).toMatchObject({ id: pairedChild.profileId, kind: 'child' });
    expect(childContext.family.id).toBe(context.family.id);
    expect(childContext.mode).toBe('teen');
  });
});

describe('update_family', () => {
  it('changes the name and the timezone, with audit', async () => {
    const client = await newUser('update-family');
    const created = await createFamily(client);
    const family = await act<{ name: string; timezone: string }>(client, 'update_family', {
      name: 'Família Souza Lima',
      timezone: 'America/Manaus',
    });
    expect(family).toMatchObject({ name: 'Família Souza Lima', timezone: 'America/Manaus' });

    const audit = await auditOf(created.family.id);
    expect(audit.at(-1)).toMatchObject({
      action: 'update_family',
      entity: 'family',
      actor_id: created.profile.id,
      before: expect.objectContaining({ name: 'Família Souza', timezone: TIMEZONE }),
      after: expect.objectContaining({ name: 'Família Souza Lima', timezone: 'America/Manaus' }),
    });
  });

  it('refuses an invalid timezone or name', async () => {
    expectRuleError((await call(guardian, 'update_family', { name: 'Família', timezone: 'Mars/Base' })).error, 'invalid_input');
    expectRuleError((await call(guardian, 'update_family', { name: '', timezone: TIMEZONE })).error, 'invalid_input');
  });

  it('a child cannot change the family', async () => {
    const { error } = await call(pairedChildClient, 'update_family', { name: 'Minha família', timezone: TIMEZONE });
    expectRuleError(error, 'not_allowed_for_actor');
  });
});

describe('add_child', () => {
  it('mode child: a child without a user, details on the first of the month and the 5 default skills', async () => {
    const birthMonth = yearsAgo(8);
    const child = await act<Profile>(guardian, 'add_child', childArgs({ birth_month: birthMonth.replace(/01$/, '17') }));
    expect(child).toMatchObject({
      family_id: context.family.id,
      kind: 'child',
      user_id: null,
      display_name: 'Ana',
      avatar_color: 'rose',
    });

    const { data: details } = await admin.from('child_details').select('*').eq('profile_id', child.id).single();
    expect(details).toMatchObject({ birth_month: birthMonth, mode: 'child', pin_hash: null });

    const skills = await skillKeysOf(child.id);
    expect(skills.map((row) => row.skills.key).sort()).toEqual(['home', 'organization', 'school', 'self_care', 'time']);
    expect(skills.every((row) => row.active && row.level === 'with_help')).toBe(true);

    const [audit] = await auditOf(child.id);
    expect(audit).toMatchObject({ action: 'add_child', entity: 'profile', actor_id: context.profile.id, before: null });
    expect(audit?.after).toMatchObject({ details: { mode: 'child' } });
    expect(audit?.after.details).not.toHaveProperty('pin_hash');
  });

  it('mode teen: the 6 default skills, with Dinheiro', async () => {
    const child = await act<Profile>(guardian, 'add_child', childArgs({ display_name: 'Bia', birth_month: yearsAgo(14), mode: 'teen' }));
    const keys = (await skillKeysOf(child.id)).map((row) => row.skills.key).sort();
    expect(keys).toEqual(['home', 'money', 'organization', 'school', 'self_care', 'time']);
  });

  it('accepts the ages 5 and 18', async () => {
    await act(guardian, 'add_child', childArgs({ display_name: 'Caio', birth_month: yearsAgo(5) }));
    await act(guardian, 'add_child', childArgs({ display_name: 'Duda', birth_month: monthsAgo(18 * 12 + 11), mode: 'teen' }));
  });

  it.each([
    ['younger than 5', { birth_month: monthsAgo(5 * 12 - 1) }],
    ['older than 18', { birth_month: yearsAgo(19) }],
    ['a future month', { birth_month: monthsAgo(-1) }],
    ['no birth month', { birth_month: null }],
    ['an empty name', { display_name: '' }],
    ['a name with 41 characters', { display_name: 'A'.repeat(41) }],
    ['a name with spaces at the ends', { display_name: ' Ana ' }],
    ['a color outside the palette', { avatar_color: '#b4532a' }],
    ['no mode', { mode: null }],
  ])('refuses %s', async (_case, fields) => {
    const { error } = await call(guardian, 'add_child', childArgs(fields));
    expectRuleError(error, 'invalid_input');
  });

  it('a child cannot add a child', async () => {
    const { error } = await call(pairedChildClient, 'add_child', childArgs());
    expectRuleError(error, 'not_allowed_for_actor');
  });

  it('the guardian reads the new child through RLS; the other family does not', async () => {
    const child = await act<Profile>(guardian, 'add_child', childArgs({ display_name: 'Eva' }));
    const own = await guardian.from('profiles').select('id').eq('id', child.id);
    expect(own.data).toEqual([{ id: child.id }]);
    const other = await otherGuardian.from('profiles').select('id').eq('id', child.id);
    expect(other.data).toEqual([]);
  });
});

describe('update_child', () => {
  let child: Profile;

  beforeAll(async () => {
    child = await act<Profile>(guardian, 'add_child', childArgs({ display_name: 'Gabi' }));
  });

  const updateArgs = (fields: Record<string, unknown> = {}) => ({
    child_id: child.id,
    display_name: 'Gabriela',
    birth_month: yearsAgo(9),
    avatar_color: 'plum',
    auto_release_confirmation: true,
    ...fields,
  });

  it('changes name, color, birth month and the automatic release, keeps the mode, with audit', async () => {
    const updated = await act<Profile>(guardian, 'update_child', updateArgs());
    expect(updated).toMatchObject({ display_name: 'Gabriela', avatar_color: 'plum', user_id: null });

    const { data: details } = await admin.from('child_details').select('*').eq('profile_id', child.id).single();
    expect(details).toMatchObject({ birth_month: yearsAgo(9), auto_release_confirmation: true, mode: 'child' });

    const audit = (await auditOf(child.id)).at(-1);
    expect(audit).toMatchObject({
      action: 'update_child',
      actor_id: context.profile.id,
      before: expect.objectContaining({ display_name: 'Gabi', avatar_color: 'rose' }),
      after: expect.objectContaining({ display_name: 'Gabriela', avatar_color: 'plum' }),
    });
  });

  it('refuses invalid values', async () => {
    for (const fields of [
      { display_name: 'G'.repeat(41) },
      { avatar_color: 'pink' },
      { birth_month: monthsAgo(-2) },
      { auto_release_confirmation: null },
    ]) {
      expectRuleError((await call(guardian, 'update_child', updateArgs(fields))).error, 'invalid_input');
    }
  });

  it('a guardian of another family gets not_found', async () => {
    const { error } = await call(otherGuardian, 'update_child', updateArgs({ display_name: 'Intrusa' }));
    expectRuleError(error, 'not_found');
  });

  it('a guardian id is not a child: not_found', async () => {
    const { error } = await call(guardian, 'update_child', updateArgs({ child_id: context.profile.id }));
    expectRuleError(error, 'not_found');
  });

  it('a child cannot update a child', async () => {
    const { error } = await call(pairedChildClient, 'update_child', updateArgs());
    expectRuleError(error, 'not_allowed_for_actor');
  });
});

describe('update_my_profile', () => {
  it('changes the own name and color, with audit', async () => {
    const client = await newUser('my-profile');
    const created = await createFamily(client);
    const profile = await act<Profile>(client, 'update_my_profile', { display_name: 'Marina S.', avatar_color: 'slate' });
    expect(profile).toMatchObject({ id: created.profile.id, display_name: 'Marina S.', avatar_color: 'slate' });
    expect((await auditOf(created.profile.id)).at(-1)).toMatchObject({
      action: 'update_my_profile',
      entity: 'profile',
      before: expect.objectContaining({ display_name: 'Marina', avatar_color: 'teal' }),
      after: expect.objectContaining({ display_name: 'Marina S.', avatar_color: 'slate' }),
    });
  });

  it('refuses invalid values', async () => {
    expectRuleError((await call(guardian, 'update_my_profile', { display_name: ' ', avatar_color: 'teal' })).error, 'invalid_input');
    expectRuleError((await call(guardian, 'update_my_profile', { display_name: 'Marina', avatar_color: 'red' })).error, 'invalid_input');
  });

  it('a child cannot use it', async () => {
    const { error } = await call(pairedChildClient, 'update_my_profile', { display_name: 'Eu', avatar_color: 'teal' });
    expectRuleError(error, 'not_allowed_for_actor');
  });

  it('the direct update granted on the own profile also obeys the palette', async () => {
    const { error } = await guardian.from('profiles').update({ avatar_color: 'primary' }).eq('id', context.profile.id);
    expect(error?.code).toBe(CHECK_VIOLATION);
  });
});

describe('constraints on profiles', () => {
  it('a guardian without a user is refused by the check', async () => {
    const { error } = await admin.from('profiles').insert({
      family_id: context.family.id,
      kind: 'guardian',
      user_id: null,
      display_name: 'Sem usuário',
      avatar_color: 'teal',
    });
    expect(error?.code).toBe(CHECK_VIOLATION);
    expect(error?.message).toContain('profiles_guardian_has_user');
  });

  it('a color outside the palette is refused by the check', async () => {
    const { error } = await admin.from('profiles').insert({
      family_id: context.family.id,
      kind: 'child',
      display_name: 'Cor errada',
      avatar_color: 'gold-surface',
    });
    expect(error?.code).toBe(CHECK_VIOLATION);
    expect(error?.message).toContain('profiles_avatar_color_in_palette');
  });

  it('a birth month that is not the first day is refused by the check', async () => {
    const { data: child } = await admin
      .from('profiles')
      .insert({ family_id: context.family.id, kind: 'child', display_name: 'Dia', avatar_color: 'gold' })
      .select('id')
      .single();
    const { error } = await admin
      .from('child_details')
      .insert({ profile_id: child?.id, birth_month: '2017-03-15', mode: 'child' });
    expect(error?.code).toBe(CHECK_VIOLATION);
  });
});

describe('avatar palette', () => {
  it('avatar_colors() returns the same list as AVATAR_COLORS in the core', async () => {
    expect(await act<string[]>(guardian, 'avatar_colors')).toEqual([...AVATAR_COLORS]);
  });
});
