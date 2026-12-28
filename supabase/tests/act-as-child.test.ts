// Integration tests for "Usar como [filho]" (B4-8, ADR-019): act_as_child runs a child's action as
// the child, only for a guardian of the same family; the audit log keeps the child as the actor and
// the guardian as who had the phone; the child's paired phone and the guardian's phone act on the
// same child at the same time, and nothing is paired or revoked. They run against the local Supabase.
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createFamily, newUser, yearsAgo, type Context, type Profile } from './family-fixtures';
import { act, balanceOf, call, expectRuleError, minutesFromNow, occurrenceFixtures, timezone } from './occurrence-fixtures';
import { PERMISSION_DENIED, admin, anonClient, cleanup, expectNoError, signInAnonymously } from './support';

interface AuditRow {
  action: string;
  actor_id: string | null;
  acting_guardian_id: string | null;
}

let ana: SupabaseClient;
let anaContext: Context;
let bruno: SupabaseClient;
let brunoProfileId: string;
let carla: SupabaseClient;
let carlaChild: Profile;
let luisa: Profile;
let caio: Profile;
let luisaPhone: SupabaseClient;

const fixtures = occurrenceFixtures(() => ({
  familyId: anaContext.family.id,
  guardianProfileId: anaContext.profile.id,
  defaultChildId: luisa.id,
}));

const asChild = <T = { id: string; status: string }>(client: SupabaseClient, childId: string, action: string, args: Record<string, unknown> = {}) =>
  call<T>(client, 'act_as_child', { child_id: childId, action, args });

async function actAsChild<T = { id: string; status: string }>(client: SupabaseClient, childId: string, action: string, args: Record<string, unknown> = {}) {
  const { data, error } = await asChild<T>(client, childId, action, args);
  expectNoError(error);
  return data;
}

async function occurrenceFor(child: Profile, options: { crystals?: number; needsConfirmation?: boolean; steps?: number } = {}) {
  const taskId = await fixtures.createTask({ childId: child.id, ...options });
  return fixtures.createOccurrence(taskId, { childId: child.id, crystals: options.crystals, needsConfirmation: options.needsConfirmation });
}

async function auditOf(occurrenceId: string): Promise<AuditRow[]> {
  const { data, error } = await admin
    .from('audit_log')
    .select('action, actor_id, acting_guardian_id')
    .eq('entity_id', occurrenceId)
    .order('seq');
  if (error) throw error;
  return data as AuditRow[];
}

async function addChild(client: SupabaseClient, name: string) {
  return act<Profile>(client, 'add_child', { display_name: name, birth_month: yearsAgo(8), mode: 'child', avatar_color: 'forest' });
}

beforeAll(async () => {
  ana = await newUser('acting-ana');
  anaContext = await createFamily(ana, { family_name: 'Família da Ana', display_name: 'Ana' });
  // "Today" of the fixtures must exist in the family's time zone.
  const { error } = await admin.from('families').update({ timezone }).eq('id', anaContext.family.id);
  if (error) throw error;
  luisa = await addChild(ana, 'Luísa');
  caio = await addChild(ana, 'Caio');

  // A second guardian of the same family, through an invite.
  bruno = await newUser('acting-bruno');
  const invite = await act<{ code: string }>(ana, 'create_invite', { invited_name: 'Bruno' });
  brunoProfileId = (await act<Context>(bruno, 'accept_invite', { code: invite.code, display_name: 'Bruno', avatar_color: 'teal' })).profile.id;

  carla = await newUser('acting-carla');
  await createFamily(carla, { family_name: 'Família da Carla', display_name: 'Carla' });
  carlaChild = await addChild(carla, 'Tom');

  // Luísa's own phone: an anonymous user paired with her.
  const phone = await signInAnonymously();
  const { code } = await act<{ code: string }>(ana, 'create_pairing_code', { child_id: luisa.id });
  expectNoError((await call(phone.client, 'pair_device', { code, platform: 'android' })).error);
  luisaPhone = phone.client;
});

afterAll(cleanup);

describe('act_as_child', () => {
  it("a guardian completes the child's task as the child: the audit log has both, the credit is the child's", async () => {
    const occurrenceId = await occurrenceFor(luisa, { crystals: 10 });
    const before = await balanceOf(luisa.id);

    expect(await actAsChild(ana, luisa.id, 'start_occurrence', { occurrence_id: occurrenceId })).toMatchObject({ status: 'in_progress' });
    expect(await actAsChild(ana, luisa.id, 'complete_occurrence', { occurrence_id: occurrenceId })).toMatchObject({
      id: occurrenceId,
      status: 'done',
    });

    expect(await auditOf(occurrenceId)).toEqual([
      { action: 'start', actor_id: luisa.id, acting_guardian_id: anaContext.profile.id },
      { action: 'complete', actor_id: luisa.id, acting_guardian_id: anaContext.profile.id },
    ]);
    expect(await balanceOf(luisa.id)).toBe(before + 10);
    // The statement says the child did it (B4-7 takes the author from the audit log).
    const [credit] = await act<{ occurrence_id: string; author_kind: string; author_name: string }[]>(ana, 'list_crystal_statement', {
      child_id: luisa.id,
      max_count: 1,
    });
    expect(credit).toMatchObject({ occurrence_id: occurrenceId, author_kind: 'child', author_name: 'Luísa' });
  });

  it("the child's own actions and the guardian's own actions keep acting_guardian_id empty", async () => {
    const occurrenceId = await occurrenceFor(luisa, { crystals: 5, needsConfirmation: true });
    await act(luisaPhone, 'start_occurrence', { occurrence_id: occurrenceId });
    await actAsChild(bruno, luisa.id, 'complete_occurrence', { occurrence_id: occurrenceId });
    await act(ana, 'approve_occurrence', { occurrence_id: occurrenceId });

    expect(await auditOf(occurrenceId)).toEqual([
      { action: 'start', actor_id: luisa.id, acting_guardian_id: null },
      { action: 'complete', actor_id: luisa.id, acting_guardian_id: brunoProfileId },
      // Right after acting as the child, the same guardian is a guardian again.
      { action: 'approve', actor_id: anaContext.profile.id, acting_guardian_id: null },
    ]);
  });

  it('every action of the child: pause, resume, steps, help, postpone', async () => {
    const occurrenceId = await occurrenceFor(luisa, { steps: 2 });
    await actAsChild(ana, luisa.id, 'start_occurrence', { occurrence_id: occurrenceId });
    const marked = await actAsChild<{ completed_step_positions: number[] }>(ana, luisa.id, 'mark_step', {
      occurrence_id: occurrenceId,
      step_position: 0,
      done: true,
    });
    expect(marked.completed_step_positions).toEqual([0]);
    const help = await actAsChild<{ occurrence_id: string; step_position: number; attended_at: string | null }>(ana, luisa.id, 'request_help', {
      occurrence_id: occurrenceId,
      step_position: 1,
    });
    expect(help).toMatchObject({ occurrence_id: occurrenceId, step_position: 1, attended_at: null });
    await actAsChild(ana, luisa.id, 'pause_occurrence', { occurrence_id: occurrenceId });
    await actAsChild(ana, luisa.id, 'resume_occurrence', { occurrence_id: occurrenceId });
    await actAsChild(ana, luisa.id, 'pause_occurrence', { occurrence_id: occurrenceId });
    const newTime = minutesFromNow(90);
    const postponed = await actAsChild<{ status: string; scheduled_at: string }>(ana, luisa.id, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: newTime,
    });
    expect(postponed.status).toBe('todo');
    expect(Date.parse(postponed.scheduled_at)).toBe(Date.parse(newTime));

    const audit = await auditOf(occurrenceId);
    expect(audit.map((row) => row.action)).toEqual(['start', 'mark_step', 'pause', 'resume', 'pause', 'postpone']);
    expect(audit.every((row) => row.actor_id === luisa.id && row.acting_guardian_id === anaContext.profile.id)).toBe(true);
  });

  it("a postpone as the child counts in the child's limit, on her own phone too", async () => {
    const occurrenceId = await occurrenceFor(luisa);
    await actAsChild(ana, luisa.id, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(60) });
    const { error } = await call(luisaPhone, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(120) });
    expectRuleError(error, 'postpone_limit_reached');
  });

  it("only the child's own occurrences: acting as Luísa, Caio's task is not found", async () => {
    const caioOccurrence = await occurrenceFor(caio);
    expectRuleError((await asChild(ana, luisa.id, 'start_occurrence', { occurrence_id: caioOccurrence })).error, 'not_found');
    expect(await auditOf(caioOccurrence)).toEqual([]);
  });

  it("another family's child, a guardian's profile and a missing id are not found", async () => {
    const occurrenceId = await occurrenceFor(luisa);
    expectRuleError((await asChild(carla, luisa.id, 'start_occurrence', { occurrence_id: occurrenceId })).error, 'not_found');
    expectRuleError((await asChild(ana, carlaChild.id, 'start_occurrence', { occurrence_id: occurrenceId })).error, 'not_found');
    expectRuleError((await asChild(ana, brunoProfileId, 'start_occurrence', { occurrence_id: occurrenceId })).error, 'not_found');
    expectRuleError(
      (await asChild(ana, '00000000-0000-0000-0000-000000000000', 'start_occurrence', { occurrence_id: occurrenceId })).error,
      'not_found',
    );
    expect(await auditOf(occurrenceId)).toEqual([]);
  });

  it('a child, an anonymous user and no session cannot act as anyone', async () => {
    const occurrenceId = await occurrenceFor(caio);
    expectRuleError((await asChild(luisaPhone, caio.id, 'start_occurrence', { occurrence_id: occurrenceId })).error, 'not_allowed_for_actor');
    expectRuleError((await asChild(luisaPhone, luisa.id, 'start_occurrence', { occurrence_id: occurrenceId })).error, 'not_allowed_for_actor');
    const stranger = await signInAnonymously();
    expectRuleError((await asChild(stranger.client, caio.id, 'start_occurrence', { occurrence_id: occurrenceId })).error, 'not_allowed_for_actor');
    expect((await asChild(anonClient(), caio.id, 'start_occurrence', { occurrence_id: occurrenceId })).error?.code).toBe(PERMISSION_DENIED);
    expect(await auditOf(occurrenceId)).toEqual([]);
  });

  it("only the child's actions: a guardian's action or an unknown one is invalid_input", async () => {
    const occurrenceId = await occurrenceFor(luisa, { needsConfirmation: true });
    await actAsChild(ana, luisa.id, 'start_occurrence', { occurrence_id: occurrenceId });
    await actAsChild(ana, luisa.id, 'complete_occurrence', { occurrence_id: occurrenceId });
    for (const action of ['approve_occurrence', 'request_revision', 'cancel_occurrence', 'save_task', 'pair_device', 'nothing']) {
      expectRuleError((await asChild(ana, luisa.id, action, { occurrence_id: occurrenceId })).error, 'invalid_input');
    }
    const { data } = await admin.from('occurrences').select('status').eq('id', occurrenceId).single();
    expect(data?.status).toBe('awaiting_confirmation');
  });

  it("the child's phone and the guardian's phone on the same child at the same time; the pairing stays", async () => {
    const occurrenceId = await occurrenceFor(luisa, { crystals: 3 });
    const other = await occurrenceFor(luisa);

    // Both at once: Luísa starts one on her phone while Ana, as Luísa, starts the other.
    const [own, acted] = await Promise.all([
      call(luisaPhone, 'start_occurrence', { occurrence_id: occurrenceId }),
      asChild(ana, luisa.id, 'start_occurrence', { occurrence_id: other }),
    ]);
    expectNoError(own.error);
    expectNoError(acted.error);
    // Ana finishes the one Luísa started; Luísa sees it done on her phone.
    await actAsChild(ana, luisa.id, 'complete_occurrence', { occurrence_id: occurrenceId });
    const { data: seen } = await luisaPhone.from('occurrences').select('status').eq('id', occurrenceId).single();
    expect(seen?.status).toBe('done');
    // The same action at the same time on both phones: one wins, the other is a rule error.
    const both = await Promise.all([
      call(luisaPhone, 'complete_occurrence', { occurrence_id: other }),
      asChild(ana, luisa.id, 'complete_occurrence', { occurrence_id: other }),
    ]);
    expect(both.filter((result) => result.error === null)).toHaveLength(1);
    expectRuleError(both.find((result) => result.error !== null)!.error, 'invalid_transition');

    // Her phone is still hers: paired, not revoked, and it still works.
    const { data: devices } = await admin.from('devices').select('revoked_at').eq('child_id', luisa.id);
    expect(devices).toEqual([{ revoked_at: null }]);
    expectNoError((await call(luisaPhone, 'touch_device')).error);
    const { data: profile } = await admin.from('profiles').select('user_id').eq('id', luisa.id).single();
    expect(profile?.user_id).not.toBeNull();
  });
});
