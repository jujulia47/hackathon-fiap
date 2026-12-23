// Integration tests for the pairing of the child's phone (ADR-018): the phone signs in as an
// anonymous user and pair_device links it to the child. Also: anonymous users are refused by every
// function for guardians and for the first access, and read nothing without a profile. They run
// against the local Supabase.
//
// The cleanup tests never move as_of forward: they backdate this file's own rows and run the jobs
// at now(), so they never touch the phones of other test files running at the same time.
import { createHash } from 'node:crypto';
import { DEFAULT_RULES_CONFIG } from '@hackathon/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createFamily, newUser, yearsAgo, type Context, type Profile } from './family-fixtures';
import { act, call, expectRuleError, occurrenceFixtures } from './occurrence-fixtures';
import { PERMISSION_DENIED, admin, cleanup, expectNoError, exposedTables, signInAnonymously } from './support';

interface CreatedCode {
  code: string;
  expires_at: string;
}

interface Phone {
  client: SupabaseClient;
  userId: string;
}

const {
  pairingCodeMinutes,
  pairingMaxFailedPerUser,
  pairingAttemptWindowMinutes,
  deviceInactiveDays,
  deviceTouchIntervalMinutes,
  orphanAnonymousHours,
} = DEFAULT_RULES_CONFIG;
const NO_ID = '00000000-0000-0000-0000-000000000000';
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const daysAgo = (days: number) => minutesAgo(days * 24 * 60);

let ana: SupabaseClient;
let anaContext: Context;
let carla: SupabaseClient;
let luisa: Profile;
let caio: Profile;
const luisaTasks: string[] = [];
const luisaOccurrences: string[] = [];

const fixtures = occurrenceFixtures(() => ({
  familyId: anaContext.family.id,
  guardianProfileId: anaContext.profile.id,
  defaultChildId: luisa.id,
}));

const addChild = (name: string) =>
  act<Profile>(ana, 'add_child', { display_name: name, birth_month: yearsAgo(8), mode: 'child', avatar_color: 'forest' });

const createCode = (client: SupabaseClient, childId: string) =>
  act<CreatedCode>(client, 'create_pairing_code', { child_id: childId });

const pair = (phone: Phone, code: string, platform = 'android') =>
  call<Context>(phone.client, 'pair_device', { code, platform });

/** A new phone (anonymous user) paired with the child, through a fresh code. */
async function pairedPhone(childId: string, platform = 'android'): Promise<Phone> {
  const phone = await signInAnonymously();
  const { code } = await createCode(ana, childId);
  const { error } = await pair(phone, code, platform);
  expectNoError(error);
  return phone;
}

/** A 6-digit code that is not this one (the wrong code of the tests). */
const otherCode = (code: string, step = 1) => String((Number(code) + step) % 1_000_000).padStart(6, '0');

async function devicesOf(childId: string) {
  const { data, error } = await admin.from('devices').select('*').eq('child_id', childId).order('paired_at');
  if (error) throw error;
  return data;
}

async function attemptsOf(userId: string) {
  const { data, error } = await admin
    .from('pairing_attempts')
    .select('succeeded, attempted_at')
    .eq('user_id', userId)
    .order('attempted_at');
  if (error) throw error;
  return data;
}

async function userIdOfProfile(profileId: string) {
  const { data, error } = await admin.from('profiles').select('user_id').eq('id', profileId).single();
  if (error) throw error;
  return data.user_id as string | null;
}

/** What a phone that is no longer the child's sees: nothing. */
async function expectReadsNothing(client: SupabaseClient) {
  expect((await call<Context | null>(client, 'get_my_context')).data).toBeNull();
  for (const table of ['tasks', 'occurrences', 'profiles', 'families', 'devices', 'ledger_entries']) {
    const { data, error } = await client.from(table).select('id');
    expectNoError(error);
    expect(data, table).toEqual([]);
  }
  expectRuleError((await call(client, 'touch_device')).error, 'not_found');
}

beforeAll(async () => {
  ana = await newUser('pairing-ana');
  anaContext = await createFamily(ana, { family_name: 'Família da Ana', display_name: 'Ana' });
  carla = await newUser('pairing-carla');
  await createFamily(carla, { family_name: 'Família da Carla', display_name: 'Carla' });
  luisa = await addChild('Luísa');
  caio = await addChild('Caio');

  for (let index = 0; index < 2; index += 1) {
    const task = await fixtures.createTask({ childId: luisa.id });
    luisaTasks.push(task);
    luisaOccurrences.push(await fixtures.createOccurrence(task, { childId: luisa.id }));
  }
  const caioTask = await fixtures.createTask({ childId: caio.id });
  await fixtures.createOccurrence(caioTask, { childId: caio.id });
});

afterAll(cleanup);

describe('create_pairing_code', () => {
  it(`returns 6 digits once, valid for ${pairingCodeMinutes} minutes; the database keeps only the hash, the audit neither`, async () => {
    const created = await createCode(ana, luisa.id);
    expect(created.code).toMatch(/^\d{6}$/);
    const minutes = (new Date(created.expires_at).getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(pairingCodeMinutes - 0.5);
    expect(minutes).toBeLessThanOrEqual(pairingCodeMinutes);

    const { data: rows } = await admin.from('pairing_codes').select('*').eq('child_id', luisa.id).is('used_at', null);
    const active = rows?.filter((row) => new Date(row.expires_at).getTime() > Date.now());
    expect(active).toHaveLength(1);
    expect(active?.[0]).toMatchObject({
      created_by: anaContext.profile.id,
      code_hash: createHash('sha256').update(created.code).digest('hex'),
    });

    const { data: audit } = await admin
      .from('audit_log')
      .select('*')
      .eq('entity', 'pairing_code')
      .eq('entity_id', active?.[0]?.id ?? NO_ID)
      .single();
    expect(audit).toMatchObject({ action: 'create_pairing_code', actor_id: anaContext.profile.id, before: null });
    expect(audit?.after).not.toHaveProperty('code_hash');
    expect(JSON.stringify(audit)).not.toContain(created.code);
  });

  it('the guardian reads the code without code_hash; asking for code_hash is refused', async () => {
    await createCode(ana, luisa.id);
    const { data, error } = await ana.from('pairing_codes').select('id, child_id, expires_at, used_at').eq('child_id', luisa.id);
    expectNoError(error);
    expect(data?.length).toBeGreaterThan(0);
    expect((await ana.from('pairing_codes').select('code_hash')).error?.code).toBe(PERMISSION_DENIED);
  });

  it('another family gets not_found; a child of the family is refused', async () => {
    expectRuleError((await call(carla, 'create_pairing_code', { child_id: luisa.id })).error, 'not_found');
    expectRuleError((await call(ana, 'create_pairing_code', { child_id: anaContext.profile.id })).error, 'not_found');
  });
});

describe('pair_device', () => {
  let phone: Phone;

  it('Ana makes a code for Luísa, a phone pairs with it and is Luísa in child mode; Ana gets device_paired', async () => {
    phone = await signInAnonymously();
    const { code } = await createCode(ana, luisa.id);
    const { data: context, error } = await pair(phone, ` ${code.slice(0, 3)} ${code.slice(3)} `, 'android');
    expectNoError(error);
    expect(context).toMatchObject({
      profile: { id: luisa.id, kind: 'child', display_name: 'Luísa' },
      family: { id: anaContext.family.id },
      mode: 'child',
    });
    expect((await call<Context>(phone.client, 'get_my_context')).data).toEqual(context);
    expect(await userIdOfProfile(luisa.id)).toBe(phone.userId);

    const { data: alerts } = await ana.from('alerts').select('kind, child_id, payload, delivery').eq('kind', 'device_paired');
    expect(alerts).toEqual([
      { kind: 'device_paired', child_id: luisa.id, payload: { platform: 'android', replaced: false }, delivery: 'now' },
    ]);
    expect(await attemptsOf(phone.userId)).toEqual([expect.objectContaining({ succeeded: true })]);

    const { data: audit } = await admin
      .from('audit_log')
      .select('action, entity, actor_id, after')
      .eq('family_id', anaContext.family.id)
      .eq('action', 'pair_device');
    expect(audit?.map((entry) => entry.entity).sort()).toEqual(['device', 'pairing_code']);
    expect(audit?.every((entry) => entry.actor_id === luisa.id)).toBe(true);
    expect(JSON.stringify(audit)).not.toContain(phone.userId);
  });

  it("the phone reads only Luísa's tasks and occurrences, and its own device", async () => {
    const { data: tasks } = await phone.client.from('tasks').select('id, child_id');
    expect(tasks?.map((task) => task.id).sort()).toEqual([...luisaTasks].sort());
    const { data: occurrences } = await phone.client.from('occurrences').select('id, child_id');
    expect(occurrences?.map((occurrence) => occurrence.id).sort()).toEqual([...luisaOccurrences].sort());

    const { data: devices } = await phone.client.from('devices').select('child_id, platform, revoked_at');
    expect(devices).toEqual([{ child_id: luisa.id, platform: 'android', revoked_at: null }]);
    // auth_user_id never leaves the database, not even for the phone itself.
    expect((await phone.client.from('devices').select('auth_user_id')).error?.code).toBe(PERMISSION_DENIED);
    // Codes and the guardians' data are not the child's to read.
    expect((await phone.client.from('pairing_codes').select('id')).data).toEqual([]);
    expect((await phone.client.from('alerts').select('id')).data).toEqual([]);
  });

  it('Ana reads the device, without auth_user_id', async () => {
    const { data } = await ana.from('devices').select('child_id, platform, paired_at, last_seen_at, revoked_at').eq('child_id', luisa.id);
    expect(data).toEqual([expect.objectContaining({ child_id: luisa.id, platform: 'android', revoked_at: null })]);
    expect((await ana.from('devices').select('auth_user_id')).error?.code).toBe(PERMISSION_DENIED);
  });

  it(`touch_device moves last_seen_at at most once every ${deviceTouchIntervalMinutes} minutes`, async () => {
    const half = deviceTouchIntervalMinutes / 2;
    const [device] = await devicesOf(luisa.id);
    const { error: backdate } = await admin.from('devices').update({ last_seen_at: minutesAgo(half) }).eq('id', device?.id ?? NO_ID);
    expect(backdate).toBeNull();
    expectNoError((await call(phone.client, 'touch_device')).error);
    // Seen half an interval ago: not written again.
    const kept = new Date((await devicesOf(luisa.id))[0]?.last_seen_at ?? 0).getTime();
    expect(Date.now() - kept).toBeGreaterThan((half - 1) * 60_000);

    await admin.from('devices').update({ last_seen_at: minutesAgo(deviceTouchIntervalMinutes + 1) }).eq('id', device?.id ?? NO_ID);
    expectNoError((await call(phone.client, 'touch_device')).error);
    const touched = new Date((await devicesOf(luisa.id))[0]?.last_seen_at ?? 0).getTime();
    expect(Date.now() - touched).toBeLessThan(60_000);
  });

  it('the same phone calling again: invalid_transition, even with a good code', async () => {
    const { code } = await createCode(ana, caio.id);
    expectRuleError((await pair(phone, code)).error, 'invalid_transition');
    expect(await userIdOfProfile(caio.id)).toBeNull();
  });

  it('a new phone: the previous one is revoked (replaced) and reads nothing at once', async () => {
    const newPhone = await pairedPhone(luisa.id, 'ios');
    await expectReadsNothing(phone.client);
    expect(await userIdOfProfile(luisa.id)).toBe(newPhone.userId);

    const devices = await devicesOf(luisa.id);
    expect(devices.map((device) => [device.platform, device.revoked_reason])).toEqual([
      ['android', 'replaced'],
      ['ios', null],
    ]);
    const { data: alerts } = await ana
      .from('alerts')
      .select('payload')
      .eq('kind', 'device_paired')
      .order('created_at', { ascending: false })
      .limit(1);
    expect(alerts?.[0]?.payload).toEqual({ platform: 'ios', replaced: true });
    phone = newPhone;
  });

  it('a guardian cannot pair; a platform out of the list is refused', async () => {
    const { code } = await createCode(ana, caio.id);
    expectRuleError((await call(ana, 'pair_device', { code, platform: 'android' })).error, 'not_allowed_for_actor');
    const stranger = await signInAnonymously();
    expect((await call(stranger.client, 'pair_device', { code, platform: 'windows' })).error?.code).toBe('22P02');
  });
});

describe('invalid codes', () => {
  it('a new code ends the previous one', async () => {
    const first = await createCode(ana, caio.id);
    const second = await createCode(ana, caio.id);
    const phone = await signInAnonymously();
    expectRuleError((await pair(phone, first.code)).error, 'invalid_code');
    expectNoError((await pair(phone, second.code)).error);
    await call(ana, 'revoke_device', { child_id: caio.id });
  });

  // The wall clock can step back (NTP, Hyper-V time sync): the previous code was created by a clock
  // that ran ahead, so its created_at is after the now() of the call that ends it.
  it('a new code ends the previous one even after the clock stepped back', async () => {
    const first = await createCode(ana, caio.id);
    const { error: ahead } = await admin
      .from('pairing_codes')
      .update({ created_at: minutesAgo(-2), expires_at: minutesAgo(-2 - pairingCodeMinutes) })
      .eq('code_hash', createHash('sha256').update(first.code).digest('hex'));
    expectNoError(ahead);

    const second = await createCode(ana, caio.id);
    const phone = await signInAnonymously();
    expectRuleError((await pair(phone, first.code)).error, 'invalid_code');
    expectNoError((await pair(phone, second.code)).error);
    await call(ana, 'revoke_device', { child_id: caio.id });
  });

  it('a code is always created valid for a positive time', async () => {
    const at = new Date().toISOString();
    const { error } = await admin.from('pairing_codes').insert({
      child_id: caio.id,
      code_hash: createHash('sha256').update('never').digest('hex'),
      created_by: anaContext.profile.id,
      created_at: at,
      expires_at: at,
    });
    expect(error).toMatchObject({ code: '23514', message: 'pairing_codes.expires_at must be after created_at' });
  });

  it('an expired code', async () => {
    const { code } = await createCode(ana, caio.id);
    const { error: backdate } = await admin
      .from('pairing_codes')
      .update({ created_at: minutesAgo(pairingCodeMinutes + 5), expires_at: minutesAgo(5) })
      .eq('code_hash', createHash('sha256').update(code).digest('hex'))
      .is('used_at', null);
    expect(backdate).toBeNull();
    const phone = await signInAnonymously();
    expectRuleError((await pair(phone, code)).error, 'invalid_code');
    expect(await attemptsOf(phone.userId)).toEqual([expect.objectContaining({ succeeded: false })]);
  });

  it('a code already used', async () => {
    const { code } = await createCode(ana, caio.id);
    expectNoError((await pair(await signInAnonymously(), code)).error);
    const late = await signInAnonymously();
    expectRuleError((await pair(late, code)).error, 'invalid_code');
    expect(await attemptsOf(late.userId)).toHaveLength(1);
    await call(ana, 'revoke_device', { child_id: caio.id });
  });

  it('a code of the wrong shape counts as a wrong code', async () => {
    const phone = await signInAnonymously();
    expectRuleError((await pair(phone, '12ab56')).error, 'invalid_code');
    expect(await attemptsOf(phone.userId)).toHaveLength(1);
  });
});

describe('attempt limit', () => {
  it(`after ${pairingMaxFailedPerUser} failures even the right code gets too_many_attempts; after ${pairingAttemptWindowMinutes} minutes it works`, async () => {
    const { code } = await createCode(ana, caio.id);
    const phone = await signInAnonymously();
    for (let step = 1; step <= pairingMaxFailedPerUser; step += 1) {
      expectRuleError((await pair(phone, otherCode(code, step))).error, 'invalid_code');
    }
    const attempts = await attemptsOf(phone.userId);
    expect(attempts).toHaveLength(pairingMaxFailedPerUser);

    const { error } = await pair(phone, code);
    expectRuleError(error, 'too_many_attempts');
    const { retry_after } = JSON.parse(error?.details ?? '{}') as { retry_after: string };
    const expected = new Date(attempts[0]?.attempted_at ?? '').getTime() + pairingAttemptWindowMinutes * 60_000;
    expect(Math.abs(new Date(retry_after).getTime() - expected)).toBeLessThan(1000);
    // Refused before the code: no attempt written, the code still unused.
    expect(await attemptsOf(phone.userId)).toHaveLength(pairingMaxFailedPerUser);
    expect(await userIdOfProfile(caio.id)).toBeNull();

    await admin
      .from('pairing_attempts')
      .update({ attempted_at: minutesAgo(pairingAttemptWindowMinutes + 1) })
      .eq('user_id', phone.userId);
    expectNoError((await pair(phone, code)).error);
    expect(await userIdOfProfile(caio.id)).toBe(phone.userId);
    await call(ana, 'revoke_device', { child_id: caio.id });
  });
});

describe('revoke_device', () => {
  it('Ana disconnects the phone: it loses access on its next call; audit by Ana', async () => {
    const phone = await pairedPhone(caio.id);
    const { data: revoked, error } = await call<Record<string, unknown>>(ana, 'revoke_device', { child_id: caio.id });
    expectNoError(error);
    expect(revoked).toMatchObject({ child_id: caio.id, revoked_reason: 'guardian' });
    expect(revoked).not.toHaveProperty('auth_user_id');
    await expectReadsNothing(phone.client);
    expect(await userIdOfProfile(caio.id)).toBeNull();

    const { data: audit } = await admin
      .from('audit_log')
      .select('actor_id, entity')
      .eq('action', 'revoke_device')
      .eq('family_id', anaContext.family.id);
    expect(audit).toContainEqual({ actor_id: anaContext.profile.id, entity: 'device' });
  });

  it('without a phone: invalid_transition; another family: not_found; the child: not_allowed_for_actor', async () => {
    expectRuleError((await call(ana, 'revoke_device', { child_id: caio.id })).error, 'invalid_transition');
    expectRuleError((await call(carla, 'revoke_device', { child_id: luisa.id })).error, 'not_found');
    const luisaPhone = await pairedPhone(luisa.id);
    expectRuleError((await call(luisaPhone.client, 'revoke_device', { child_id: luisa.id })).error, 'not_allowed_for_actor');
  });
});

describe('daily cleanup', () => {
  it(`a phone not opened for ${deviceInactiveDays} days is revoked (inactive); ${orphanAnonymousHours} hours later its anonymous user is deleted`, async () => {
    const phone = await pairedPhone(caio.id);
    const [active] = (await devicesOf(caio.id)).filter((device) => device.revoked_at === null);
    await admin.from('devices').update({ last_seen_at: daysAgo(deviceInactiveDays + 1) }).eq('id', active?.id ?? NO_ID);

    const asOf = new Date().toISOString();
    const { data: result, error } = await admin.rpc('daily_cleanup', { as_of: asOf });
    expectNoError(error);
    expect(result.inactive_devices).toBeGreaterThanOrEqual(1);
    const [revoked] = (await devicesOf(caio.id)).filter((device) => device.id === active?.id);
    expect(revoked).toMatchObject({ revoked_reason: 'inactive', revoked_at: expect.any(String) });
    expect(await userIdOfProfile(caio.id)).toBeNull();
    await expectReadsNothing(phone.client);
    const { data: audit } = await admin
      .from('audit_log')
      .select('actor_id')
      .eq('action', 'revoke_inactive_device')
      .eq('entity_id', active?.id ?? NO_ID);
    expect(audit).toEqual([{ actor_id: null }]);

    // Unpaired for less than orphanAnonymousHours: kept.
    let orphans = (await admin.rpc('orphan_anonymous_users', { as_of: asOf })).data as string[];
    expect(orphans).not.toContain(phone.userId);

    // Unpaired for more than orphanAnonymousHours: deleted, with its sessions; the device keeps its history.
    await admin.from('devices').update({ revoked_at: minutesAgo(orphanAnonymousHours * 60 + 60) }).eq('id', active?.id ?? NO_ID);
    orphans = (await admin.rpc('orphan_anonymous_users', { as_of: new Date().toISOString() })).data as string[];
    expect(orphans).toContain(phone.userId);
    expectNoError((await admin.rpc('daily_cleanup')).error);
    expect((await admin.auth.admin.getUserById(phone.userId)).error?.status).toBe(404);
    const [kept] = (await devicesOf(caio.id)).filter((device) => device.id === active?.id);
    expect(kept).toMatchObject({ revoked_reason: 'inactive', auth_user_id: null });
  });

  it(`a phone that never paired is an orphan only ${orphanAnonymousHours} hours after it was created; a paired one never is`, async () => {
    const fresh = await signInAnonymously();
    const paired = await pairedPhone(caio.id);
    const orphansAt = async (asOf: Date) =>
      (await admin.rpc('orphan_anonymous_users', { as_of: asOf.toISOString() })).data as string[];

    expect(await orphansAt(new Date())).not.toContain(fresh.userId);
    // Only listed, never deleted here: moving as_of forward would touch other files' phones.
    const later = new Date(Date.now() + orphanAnonymousHours * 3_600_000 + 60_000);
    expect(await orphansAt(later)).toContain(fresh.userId);
    expect(await orphansAt(new Date(Date.now() + 365 * 24 * 3_600_000))).not.toContain(paired.userId);
    await call(ana, 'revoke_device', { child_id: caio.id });
  });

  it('the cleanup functions answer only to the secret key', async () => {
    for (const fn of ['revoke_inactive_devices', 'delete_orphan_anonymous_users', 'orphan_anonymous_users', 'clean_pairing_attempts']) {
      expect((await ana.rpc(fn)).error?.code, fn).toBe(PERMISSION_DENIED);
    }
  });
});

describe('anonymous users', () => {
  let anonymous: Phone;
  let luisaPhone: Phone;

  beforeAll(async () => {
    anonymous = await signInAnonymously();
    luisaPhone = await pairedPhone(luisa.id);
  });

  it('cannot create a family', async () => {
    const { error } = await call(anonymous.client, 'create_family', {
      family_name: 'Família X',
      display_name: 'X',
      avatar_color: 'teal',
    });
    expectRuleError(error, 'not_allowed_for_actor');
  });

  it('cannot accept an invite, and the refusal writes no attempt', async () => {
    const { code } = await act<{ code: string }>(ana, 'create_invite', { invited_name: 'Bruno' });
    const { error } = await call(anonymous.client, 'accept_invite', { code, display_name: 'Bruno', avatar_color: 'gold' });
    expectRuleError(error, 'not_allowed_for_actor');
    const { data } = await admin.from('invite_attempts').select('id').eq('user_id', anonymous.userId);
    expect(data).toEqual([]);
  });

  // Every function that goes through require_guardian, with arguments that would otherwise reach it.
  const GUARDIAN_FUNCTIONS: [string, Record<string, unknown>][] = [
    ['add_child', { display_name: 'X', birth_month: '2018-01-01', mode: 'child', avatar_color: 'gold' }],
    ['update_child', { child_id: NO_ID, display_name: 'X', birth_month: '2018-01-01', avatar_color: 'gold', auto_release_confirmation: false }],
    ['update_family', { name: 'X', timezone: 'America/Sao_Paulo' }],
    ['update_my_profile', { display_name: 'X', avatar_color: 'gold' }],
    ['create_invite', { invited_name: 'X' }],
    ['cancel_invite', { invite_id: NO_ID }],
    ['save_task', { task: {}, expected_version: null }],
    ['set_task_status', { task_id: NO_ID, status: 'paused', expected_version: 1 }],
    ['accept_confirmation_release', { task_id: NO_ID }],
    ['run_demo_jobs', {}],
    ['mark_alerts_read', { alert_ids: [] }],
    ['create_pairing_code', { child_id: NO_ID }],
    ['revoke_device', { child_id: NO_ID }],
  ];

  it.each(GUARDIAN_FUNCTIONS)('%s: not_allowed_for_actor, without a profile and as a paired phone', async (fn, args) => {
    expectRuleError((await call(anonymous.client, fn, args)).error, 'not_allowed_for_actor');
    expectRuleError((await call(luisaPhone.client, fn, args)).error, 'not_allowed_for_actor');
  });

  // The guardian actions on an occurrence find it first: without a profile there is none to find.
  it('approve_occurrences: each id comes back as an error, nothing found', async () => {
    const { data, error } = await call<{ result: string; error_code: string }[]>(anonymous.client, 'approve_occurrences', {
      occurrence_ids: [NO_ID],
    });
    expectNoError(error);
    expect(data).toEqual([expect.objectContaining({ result: 'error', error_code: 'not_found' })]);
  });

  it.each([
    ['approve_occurrence', { occurrence_id: NO_ID }],
    ['request_revision', { occurrence_id: NO_ID, note: 'x' }],
    ['correct_occurrence', { occurrence_id: NO_ID, reason: 'x' }],
    ['cancel_occurrence', { occurrence_id: NO_ID }],
    ['attend_help_request', { help_request_id: NO_ID }],
  ] as [string, Record<string, unknown>][])('%s: a rule error, nothing found', async (fn, args) => {
    const { error } = await call(anonymous.client, fn, args);
    expect(error?.code).toBe('RL001');
    expect(['not_found', 'not_allowed_for_actor']).toContain(error?.message);
  });

  it('without a profile, reads no row of any table or view of the API', async () => {
    const tables = await exposedTables();
    expect(Object.keys(tables)).toEqual(
      expect.arrayContaining(['devices', 'pairing_codes', 'pairing_attempts', 'skills', 'tasks', 'occurrences', 'profiles']),
    );
    // The tables do have rows: those of this file's family, at least.
    for (const table of ['families', 'profiles', 'child_details', 'skills', 'tasks', 'occurrences', 'devices', 'pairing_codes', 'alerts', 'audit_log']) {
      const { count } = await admin.from(table).select('*', { count: 'exact', head: true });
      expect(count, table).toBeGreaterThan(0);
    }
    // Each column on its own: a table with columns kept out of the grant (code_hash, pin_hash,
    // auth_user_id) refuses "*", but its granted columns must still show no row.
    for (const [table, columns] of Object.entries(tables)) {
      let readable = 0;
      for (const column of columns) {
        const { data, error } = await anonymous.client.from(table).select(column);
        if (error) {
          expect(error.code, `${table}.${column}`).toBe(PERMISSION_DENIED);
          continue;
        }
        readable += 1;
        expect(data, `${table}.${column}`).toEqual([]);
      }
      // The attempts have no grant at all; every other table has at least one readable column.
      if (!table.endsWith('_attempts')) expect(readable, table).toBeGreaterThan(0);
    }
  });
});
