// Integration tests for guardian invites: create, cancel and accept, the attempt limit and the
// race between two people with the same code. They run against the local Supabase.
import { createHash } from 'node:crypto';
import { DEFAULT_RULES_CONFIG } from '@hackathon/core';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createFamily, newUser, yearsAgo, type Context, type Profile } from './family-fixtures';
import { act, call, expectRuleError } from './occurrence-fixtures';
import { PERMISSION_DENIED, admin, cleanup, createChild, signIn } from './support';

interface CreatedInvite {
  invite_id: string;
  code: string;
  expires_at: string;
}

const CODE_FORMAT = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
const { inviteMaxActive, inviteMaxFailedAttempts, inviteAttemptWindowMinutes, inviteValidHours } =
  DEFAULT_RULES_CONFIG;

let ana: SupabaseClient;
let anaContext: Context;
let carla: SupabaseClient;
let labelCount = 0;

/** A fresh user with no profile, with a label that never repeats in this run. */
const invitee = () => newUser(`invitee-${(labelCount += 1)}`);

const createInvite = (client: SupabaseClient, invitedName = 'Bruno') =>
  act<CreatedInvite>(client, 'create_invite', { invited_name: invitedName });

const accept = (client: SupabaseClient, code: string, displayName = 'Bruno') =>
  call<Context>(client, 'accept_invite', { code, display_name: displayName, avatar_color: 'forest' });

async function userIdOf(client: SupabaseClient): Promise<string> {
  const { data } = await client.auth.getUser();
  if (!data.user) throw new Error('No user');
  return data.user.id;
}

async function attemptsOf(client: SupabaseClient) {
  const { data, error } = await admin
    .from('invite_attempts')
    .select('succeeded, attempted_at')
    .eq('user_id', await userIdOf(client))
    .order('attempted_at');
  if (error) throw error;
  return data;
}

/** Expected: no error, or the error of a returned (not raised) rule error, which looks the same. */
function expectInvalidCode(error: PostgrestError | null) {
  expectRuleError(error, 'invalid_code');
}

beforeAll(async () => {
  ana = await newUser('ana');
  anaContext = await createFamily(ana, { family_name: 'Família da Ana', display_name: 'Ana' });
  carla = await newUser('carla');
  await createFamily(carla, { family_name: 'Família da Carla', display_name: 'Carla' });
});

afterAll(cleanup);

describe('create_invite', () => {
  it('returns a formatted code once; the database keeps only its hash, and the audit has neither', async () => {
    const invite = await createInvite(ana, 'Bruno Lima');
    expect(invite.code).toMatch(CODE_FORMAT);
    const hours = (new Date(invite.expires_at).getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(inviteValidHours - 0.1);
    expect(hours).toBeLessThanOrEqual(inviteValidHours);

    const { data: row } = await admin.from('invites').select('*').eq('id', invite.invite_id).single();
    const normalized = invite.code.replace('-', '');
    expect(row).toMatchObject({
      family_id: anaContext.family.id,
      invited_name: 'Bruno Lima',
      created_by: anaContext.profile.id,
      code_hash: createHash('sha256').update(normalized).digest('hex'),
      accepted_by: null,
      canceled_at: null,
    });
    expect(JSON.stringify(row)).not.toContain(normalized);

    const { data: audit } = await admin
      .from('audit_log')
      .select('action, entity, after')
      .eq('entity_id', invite.invite_id);
    expect(audit).toEqual([expect.objectContaining({ action: 'create_invite', entity: 'invite' })]);
    expect(audit?.[0]?.after).not.toHaveProperty('code_hash');
    expect(JSON.stringify(audit)).not.toContain(normalized);
  });

  it.each([
    ['an empty name', ''],
    ['a name with 41 characters', 'B'.repeat(41)],
    ['a name with spaces at the ends', ' Bruno '],
  ])('refuses %s', async (_case, invitedName) => {
    expectRuleError((await call(ana, 'create_invite', { invited_name: invitedName })).error, 'invalid_input');
  });

  it(`refuses invite number ${inviteMaxActive + 1} while ${inviteMaxActive} are active; canceling one frees a place`, async () => {
    const dani = await newUser('dani');
    await createFamily(dani, { family_name: 'Família da Dani', display_name: 'Dani' });
    const invites: CreatedInvite[] = [];
    for (let index = 0; index < inviteMaxActive; index += 1) {
      invites.push(await createInvite(dani, `Convidado ${index + 1}`));
    }
    expectRuleError((await call(dani, 'create_invite', { invited_name: 'Sobrando' })).error, 'invalid_transition');

    await act(dani, 'cancel_invite', { invite_id: invites[0]?.invite_id });
    await createInvite(dani, 'Sobrando');

    // Expired invites do not hold a place either.
    await admin
      .from('invites')
      .update({ created_at: new Date(Date.now() - 3 * 86_400_000).toISOString(), expires_at: new Date(Date.now() - 86_400_000).toISOString() })
      .eq('id', invites[1]?.invite_id);
    await createInvite(dani, 'Mais um');
  });

  it('a child cannot create an invite', async () => {
    const child = await createChild(anaContext.family.id, 'invite-child');
    const childClient = await signIn(child.email);
    expectRuleError((await call(childClient, 'create_invite', { invited_name: 'Tio' })).error, 'not_allowed_for_actor');
  });
});

describe('accept_invite', () => {
  it('Bruno signs up and joins the family of Ana; Ana gets guardian_joined; Bruno sees the tasks and children', async () => {
    const child = await act<Profile>(ana, 'add_child', {
      display_name: 'Lia',
      birth_month: yearsAgo(8),
      mode: 'child',
      avatar_color: 'gold',
    });
    const task = await act<{ id: string }>(ana, 'save_task', {
      task: {
        child_id: child.id,
        title: 'Arrumar a mochila',
        icon: 'backpack',
        category: 'school',
        days_of_week: [0, 1, 2, 3, 4, 5, 6],
        time_of_day: '20:00',
      },
      expected_version: null,
    });
    const invite = await createInvite(ana);

    const bruno = await invitee();
    expect(await act<Context | null>(bruno, 'get_my_context')).toBeNull();
    const { data: joined, error } = await accept(bruno, invite.code);
    expect(error).toBeNull();
    expect(joined).toEqual({
      profile: { id: expect.any(String), kind: 'guardian', display_name: 'Bruno', avatar_color: 'forest' },
      family: anaContext.family,
      mode: null,
    });
    expect(await act<Context>(bruno, 'get_my_context')).toEqual(joined);

    const { data: inviteRow } = await admin.from('invites').select('*').eq('id', invite.invite_id).single();
    expect(inviteRow).toMatchObject({ accepted_by: joined.profile.id, accepted_at: expect.any(String) });
    expect(await attemptsOf(bruno)).toEqual([expect.objectContaining({ succeeded: true })]);

    const { data: alerts } = await ana.from('alerts').select('kind, payload, delivery, read_by').eq('kind', 'guardian_joined');
    expect(alerts).toEqual([
      {
        kind: 'guardian_joined',
        payload: { profile_id: joined.profile.id, name: 'Bruno' },
        delivery: 'now',
        read_by: [joined.profile.id],
      },
    ]);

    const children = await bruno.from('profiles').select('id').eq('kind', 'child');
    expect(children.data?.map((row) => row.id)).toContain(child.id);
    const tasks = await bruno.from('tasks').select('id');
    expect(tasks.data).toEqual([{ id: task.id }]);
    const invites = await bruno.from('invites').select('id').eq('id', invite.invite_id);
    expect(invites.data).toEqual([{ id: invite.invite_id }]);

    const { data: audit } = await admin
      .from('audit_log')
      .select('action, entity, actor_id')
      .eq('action', 'accept_invite')
      .eq('actor_id', joined.profile.id);
    expect(audit?.map((entry) => entry.entity).sort()).toEqual(['invite', 'profile']);
  });

  it.each([
    ['lowercase', (code: string) => code.toLowerCase()],
    ['without the hyphen', (code: string) => code.replace('-', '')],
    ['with spaces', (code: string) => ` ${code.slice(0, 2)} ${code.slice(2).replace('-', ' - ')} `],
  ])('accepts the code %s', async (_case, transform) => {
    const invite = await createInvite(ana, 'Primo');
    const { data, error } = await accept(await invitee(), transform(invite.code), 'Primo');
    expect(error).toBeNull();
    expect(data.family.id).toBe(anaContext.family.id);
  });

  describe('invalid_code, with the failed attempt kept', () => {
    it('a wrong code', async () => {
      const client = await invitee();
      expectInvalidCode((await accept(client, 'ZZZZ-ZZZZ')).error);
      expect(await attemptsOf(client)).toEqual([expect.objectContaining({ succeeded: false })]);
      expect(await act<Context | null>(client, 'get_my_context')).toBeNull();
    });

    it('an expired code', async () => {
      const invite = await createInvite(ana, 'Expirado');
      const { error: updateError } = await admin
        .from('invites')
        .update({
          created_at: new Date(Date.now() - 3 * 86_400_000).toISOString(),
          expires_at: new Date(Date.now() - 1000).toISOString(),
        })
        .eq('id', invite.invite_id);
      expect(updateError).toBeNull();
      const client = await invitee();
      expectInvalidCode((await accept(client, invite.code)).error);
      expect(await attemptsOf(client)).toHaveLength(1);
    });

    it('a canceled code', async () => {
      const invite = await createInvite(ana, 'Cancelado');
      await act(ana, 'cancel_invite', { invite_id: invite.invite_id });
      const client = await invitee();
      expectInvalidCode((await accept(client, invite.code)).error);
      expect(await attemptsOf(client)).toHaveLength(1);
    });

    it('a code already used', async () => {
      const invite = await createInvite(ana, 'Usado');
      expect((await accept(await invitee(), invite.code, 'Primeiro')).error).toBeNull();
      const client = await invitee();
      expectInvalidCode((await accept(client, invite.code, 'Segundo')).error);
      expect(await attemptsOf(client)).toHaveLength(1);
    });
  });

  it(`after ${inviteMaxFailedAttempts} failures even the right code gets too_many_attempts; after the window it works`, async () => {
    const invite = await createInvite(ana, 'Paciente');
    const client = await invitee();
    for (let index = 0; index < inviteMaxFailedAttempts; index += 1) {
      expectInvalidCode((await accept(client, `WRNG-${index}AAA`)).error);
    }
    const attempts = await attemptsOf(client);
    expect(attempts).toHaveLength(inviteMaxFailedAttempts);

    const { error } = await accept(client, invite.code);
    expectRuleError(error, 'too_many_attempts');
    const { retry_after } = JSON.parse(error?.details ?? '{}') as { retry_after: string };
    expect(retry_after).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    const expected = new Date(attempts[0]?.attempted_at ?? '').getTime() + inviteAttemptWindowMinutes * 60_000;
    expect(Math.abs(new Date(retry_after).getTime() - expected)).toBeLessThan(1000);
    // The blocked call is not an attempt: it does not push the wait further.
    expect(await attemptsOf(client)).toHaveLength(inviteMaxFailedAttempts);

    // The window passes (moved back by the database owner).
    const past = new Date(Date.now() - (inviteAttemptWindowMinutes + 1) * 60_000).toISOString();
    await admin.from('invite_attempts').update({ attempted_at: past }).eq('user_id', await userIdOf(client));
    const { data, error: retryError } = await accept(client, invite.code);
    expect(retryError).toBeNull();
    expect(data.family.id).toBe(anaContext.family.id);
  });

  it('a user that already has a family gets invalid_transition', async () => {
    const invite = await createInvite(ana, 'Carla');
    expectRuleError((await accept(carla, invite.code, 'Carla')).error, 'invalid_transition');
    expectRuleError((await accept(ana, invite.code, 'Ana')).error, 'invalid_transition');
  });

  it('refuses an invalid name or color, without spending the code or counting an attempt', async () => {
    const invite = await createInvite(ana, 'Nome');
    const client = await invitee();
    expectRuleError((await accept(client, invite.code, ' ')).error, 'invalid_input');
    expectRuleError(
      (await call(client, 'accept_invite', { code: invite.code, display_name: 'Ok', avatar_color: 'pink' })).error,
      'invalid_input',
    );
    expect(await attemptsOf(client)).toEqual([]);
    expect((await accept(client, invite.code, 'Ok')).error).toBeNull();
  });

  it('two people with the same code at the same time: only one joins, the other gets invalid_code', async () => {
    const invite = await createInvite(ana, 'Corrida');
    const [first, second] = await Promise.all([invitee(), invitee()]);
    const results = await Promise.all([accept(first, invite.code, 'Um'), accept(second, invite.code, 'Dois')]);
    const winners = results.filter((result) => result.error === null);
    const losers = results.filter((result) => result.error !== null);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(1);
    expectInvalidCode(losers[0]?.error ?? null);

    const { data: guardians } = await admin
      .from('profiles')
      .select('display_name')
      .eq('family_id', anaContext.family.id)
      .in('display_name', ['Um', 'Dois']);
    expect(guardians).toHaveLength(1);
  });
});

describe('cancel_invite', () => {
  it('cancels an open invite, with audit, and returns it without code_hash', async () => {
    const invite = await createInvite(ana, 'Vizinho');
    const canceled = await act<Record<string, unknown>>(ana, 'cancel_invite', { invite_id: invite.invite_id });
    expect(canceled).toMatchObject({ id: invite.invite_id, canceled_by: anaContext.profile.id });
    expect(canceled).not.toHaveProperty('code_hash');
    const { data: audit } = await admin
      .from('audit_log')
      .select('action')
      .eq('entity_id', invite.invite_id)
      .eq('action', 'cancel_invite');
    expect(audit).toHaveLength(1);
  });

  it('an invite already canceled or accepted: invalid_transition', async () => {
    const canceled = await createInvite(ana, 'Duas vezes');
    await act(ana, 'cancel_invite', { invite_id: canceled.invite_id });
    expectRuleError((await call(ana, 'cancel_invite', { invite_id: canceled.invite_id })).error, 'invalid_transition');

    const accepted = await createInvite(ana, 'Aceito');
    expect((await accept(await invitee(), accepted.code, 'Aceito')).error).toBeNull();
    expectRuleError((await call(ana, 'cancel_invite', { invite_id: accepted.invite_id })).error, 'invalid_transition');
  });

  it('a guardian of another family gets not_found', async () => {
    const invite = await createInvite(ana, 'Alheio');
    expectRuleError((await call(carla, 'cancel_invite', { invite_id: invite.invite_id })).error, 'not_found');
  });
});

describe('clean_invite_attempts', () => {
  it('deletes the attempts older than 7 days and keeps the newer ones', async () => {
    const client = await invitee();
    const userId = await userIdOf(client);
    const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
    const { error: insertError } = await admin.from('invite_attempts').insert([
      { user_id: userId, succeeded: false, attempted_at: daysAgo(8) },
      { user_id: userId, succeeded: false, attempted_at: daysAgo(6) },
    ]);
    expect(insertError).toBeNull();

    const { data: deleted, error } = await admin.rpc('clean_invite_attempts');
    expect(error).toBeNull();
    expect(deleted).toBeGreaterThanOrEqual(1);
    const remaining = await attemptsOf(client);
    expect(remaining).toHaveLength(1);
    expect(new Date(remaining[0]?.attempted_at ?? '').getTime()).toBeGreaterThan(Date.now() - 7 * 86_400_000);
  });

  it('daily-cleanup runs once a day in pg_cron, in place of the old clean-invite-attempts', async () => {
    const { data: jobs, error } = await admin.rpc('cron_jobs');
    expect(error).toBeNull();
    expect(jobs).toContainEqual({
      jobname: 'daily-cleanup',
      schedule: '0 3 * * *',
      command: 'select public.daily_cleanup()',
      active: true,
    });
    expect(jobs?.map((job: { jobname: string }) => job.jobname)).not.toContain('clean-invite-attempts');
  });

  it('daily_cleanup cleans the attempts and the pg_cron run history, only with the secret key', async () => {
    const { data, error } = await admin.rpc('daily_cleanup');
    expect(error).toBeNull();
    expect(data).toEqual({
      invite_attempts: expect.any(Number),
      pairing_attempts: expect.any(Number),
      inactive_devices: expect.any(Number),
      anonymous_users: expect.any(Number),
      cron_runs: expect.any(Number),
    });
    expect((await admin.rpc('clean_cron_history')).error).toBeNull();
    for (const fn of ['daily_cleanup', 'clean_cron_history', 'clean_invite_attempts']) {
      expect((await ana.rpc(fn)).error?.code).toBe(PERMISSION_DENIED);
    }
  });
});

describe('reads through the API', () => {
  it('the other family does not read the invites', async () => {
    const invite = await createInvite(ana, 'Segredo');
    const { data, error } = await carla.from('invites').select('id').eq('id', invite.invite_id);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('nobody reads code_hash', async () => {
    const { error } = await ana.from('invites').select('code_hash');
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it('nobody reads or writes invite_attempts', async () => {
    for (const client of [ana, await invitee()]) {
      expect((await client.from('invite_attempts').select('id')).error?.code).toBe(PERMISSION_DENIED);
      const insert = await client.from('invite_attempts').insert({ user_id: await userIdOf(client), succeeded: true });
      expect(insert.error?.code).toBe(PERMISSION_DENIED);
    }
  });

  it('nobody writes invites directly', async () => {
    const { error } = await ana.from('invites').update({ invited_name: 'Outro' }).eq('family_id', anaContext.family.id);
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it('the direct update of profiles is denied', async () => {
    const { error } = await ana.from('profiles').update({ display_name: 'Ana B.' }).eq('id', anaContext.profile.id);
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});
