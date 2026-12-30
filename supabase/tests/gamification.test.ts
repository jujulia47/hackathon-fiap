// Integration tests of the gamification engine (B5-1): footprints in the transaction that closes an
// occurrence, the skill level up and down (window of weight 5, secondary skills at half), the level
// changes and badges in the guardians' center, the confidence (suggestion, release, return), the
// correction, Concentração and the isolation between families. They run against the local Supabase.
import { BADGE_TYPES, SKILL_BADGE_TYPES, addDays } from '@hackathon/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  act,
  call,
  createTimezoneFamily,
  expectRuleError,
  hoursAgo,
  levelOf,
  occurrenceFixtures,
  today,
} from './occurrence-fixtures';
import { CHECK_VIOLATION, UNIQUE_VIOLATION, admin, cleanup, createChild, createGuardian, runId, signIn, type TestProfile } from './support';

interface Notice {
  id: string;
  action: string;
  entity: string;
  entity_id: string;
  actor_id: string | null;
  child_id: string | null;
  task_id: string | null;
  read: boolean;
  details: { skill_name?: string; level?: string; badge?: string };
  pending: boolean;
}

interface Footprint {
  skill_id: string;
  mark: string | null;
  weight: number;
  removed_at: string | null;
}

let familyId: string;
let ana: TestProfile;
let bruno: TestProfile;
let otherFamilyId: string;
let otherGuardian: TestProfile;
let otherChild: TestProfile;
const clients = {} as Record<'ana' | 'bruno' | 'otherGuardian' | 'otherChild', SupabaseClient>;

const fixtures = occurrenceFixtures(() => ({ familyId, guardianProfileId: ana.profileId, defaultChildId: ana.profileId }));
const otherFixtures = occurrenceFixtures(() => ({
  familyId: otherFamilyId,
  guardianProfileId: otherGuardian.profileId,
  defaultChildId: otherChild.profileId,
}));

beforeAll(async () => {
  familyId = await createTimezoneFamily(`Gamification ${runId}`);
  ana = await createGuardian(familyId, 'gamification-ana');
  bruno = await createGuardian(familyId, 'gamification-bruno');
  otherFamilyId = await createTimezoneFamily(`Gamification other ${runId}`);
  otherGuardian = await createGuardian(otherFamilyId, 'gamification-other');
  otherChild = await createChild(otherFamilyId, 'gamification-other-child');
  clients.ana = await signIn(ana.email);
  clients.bruno = await signIn(bruno.email);
  clients.otherGuardian = await signIn(otherGuardian.email);
  clients.otherChild = await signIn(otherChild.email);
});

afterAll(cleanup);

/** A child of the family, signed in, so each test has its own badges and levels. */
async function newChild(label: string, mode: 'child' | 'teen' = 'child') {
  const profile = await createChild(familyId, `gamification-${label}`, mode);
  return { ...profile, client: await signIn(profile.email) };
}

async function setLevel(childId: string, skillId: string, level: string) {
  const { error } = await admin.from('child_skills').upsert({ child_id: childId, skill_id: skillId, level });
  if (error) throw error;
}

async function footprintsOf(occurrenceId: string): Promise<Footprint[]> {
  const { data, error } = await admin
    .from('footprints')
    .select('skill_id, mark, weight, removed_at')
    .eq('occurrence_id', occurrenceId)
    .order('weight', { ascending: false });
  if (error) throw error;
  return data as Footprint[];
}

async function badgesOf(childId: string) {
  const { data, error } = await admin.from('badges').select('type, skill_id').eq('child_id', childId).order('created_at');
  if (error) throw error;
  return data;
}

const notices = async (client: SupabaseClient = clients.ana) => act<Notice[]>(client, 'list_system_notices', { max_count: 100 });
const noticesOf = async (childId: string, client?: SupabaseClient) =>
  (await notices(client)).filter((notice) => notice.child_id === childId);

/** A finished occurrence of the history, with its footprint on one skill. */
const history = (taskId: string, childId: string, day: number, mark: string | null, skillId: string, weight = 1) =>
  fixtures.createOccurrence(taskId, {
    childId,
    day: addDays(today, day),
    finished: mark === null ? { status: 'not_done' } : { status: 'done', mark, footprints: [{ skillId, weight }] },
  });

async function startAndComplete(client: SupabaseClient, occurrenceId: string) {
  await act(client, 'start_occurrence', { occurrence_id: occurrenceId });
  return act(client, 'complete_occurrence', { occurrence_id: occurrenceId });
}

const closePastDays = () => act<number>(admin, 'close_past_days', { family_id: familyId, as_of: new Date().toISOString() });

describe('footprints in the transaction that closes the occurrence', () => {
  it('every way of closing leaves them, with 1 on the primary skill and 0.5 on the secondary', async () => {
    const lia = await newChild('footprints');
    const teen = await newChild('footprints-teen', 'teen');
    const organization = await fixtures.createSkill('Organization footprints');
    const school = await fixtures.createSkill('School footprints');
    const skills = [
      { skillId: organization, primary: true },
      { skillId: school, primary: false },
    ];
    const expected = (mark: string | null) => [
      { skill_id: organization, mark, weight: 1, removed_at: null },
      { skill_id: school, mark, weight: 0.5, removed_at: null },
    ];

    // Done without confirmation.
    const plain = await fixtures.createOccurrence(await fixtures.createTask({ childId: lia.profileId, skills }), { childId: lia.profileId });
    await startAndComplete(lia.client, plain);
    expect(await footprintsOf(plain)).toEqual(expected('independent'));

    // Done with confirmation: nothing while it waits, the footprint with the approval.
    const confirmed = await fixtures.createOccurrence(await fixtures.createTask({ childId: lia.profileId, skills, needsConfirmation: true }), {
      childId: lia.profileId,
      needsConfirmation: true,
    });
    await startAndComplete(lia.client, confirmed);
    expect(await footprintsOf(confirmed)).toEqual([]);
    await act(clients.ana, 'approve_occurrence', { occurrence_id: confirmed });
    expect(await footprintsOf(confirmed)).toEqual(expected('independent'));

    // Approved by the system after 24 hours.
    const waiting = await fixtures.createOccurrence(await fixtures.createTask({ childId: lia.profileId, skills, needsConfirmation: true }), {
      childId: lia.profileId,
      needsConfirmation: true,
      extra: { status: 'awaiting_confirmation', awaiting_confirmation_since: hoursAgo(25) },
    });
    await act(admin, 'run_family_jobs', { family_id: familyId, as_of: new Date().toISOString() });
    expect(await footprintsOf(waiting)).toEqual(expected('independent'));

    // Not done at the day's close: no mark, against every skill.
    const yesterday = await fixtures.createOccurrence(await fixtures.createTask({ childId: lia.profileId, skills }), {
      childId: lia.profileId,
      day: addDays(today, -1),
    });
    await closePastDays();
    expect(await footprintsOf(yesterday)).toEqual(expected(null));

    // The teen's "Hoje não vou fazer".
    const skipped = await fixtures.createOccurrence(await fixtures.createTask({ childId: teen.profileId, skills }), { childId: teen.profileId });
    await act(teen.client, 'skip_today', { occurrence_id: skipped });
    expect(await footprintsOf(skipped)).toEqual(expected(null));
  });
});

describe('skill level', () => {
  it('moves up with 4 of 5: the alert, the audit log by the system, the notice and Caminho aberto', async () => {
    const lia = await newChild('up');
    const skill = await fixtures.createSkill('Organização up');
    const taskId = await fixtures.createTask({ childId: lia.profileId, skills: [{ skillId: skill, primary: true }] });
    for (const day of [-5, -4, -3]) await history(taskId, lia.profileId, day, 'reminded', skill);
    await history(taskId, lia.profileId, -2, 'helped', skill);

    // 3 reminded + 1 helped + today's: an independent mark makes 4 of 5 at with_reminder or above.
    const occurrenceId = await fixtures.createOccurrence(taskId, { childId: lia.profileId });
    await startAndComplete(lia.client, occurrenceId);
    expect((await levelOf(lia.profileId, skill))?.level).toBe('with_reminder');

    const audit = await admin
      .from('audit_log')
      .select('actor_id, before, after')
      .eq('entity', 'skill')
      .eq('entity_id', skill)
      .eq('action', 'level_up')
      .single();
    expect(audit.data).toMatchObject({
      actor_id: null,
      before: { child_id: lia.profileId, level: 'with_help' },
      after: { child_id: lia.profileId, level: 'with_reminder', skill_name: `Organização up ${runId}`, occurrence_id: occurrenceId },
    });
    const alerts = await admin.from('alerts').select('kind, payload').eq('occurrence_id', occurrenceId);
    expect(alerts.data).toContainEqual({ kind: 'level_up', payload: { skill_id: skill, from: 'with_help', to: 'with_reminder' } });

    const center = await noticesOf(lia.profileId);
    expect(center).toContainEqual(
      expect.objectContaining({
        action: 'level_up',
        entity: 'skill',
        entity_id: skill,
        details: { skill_name: `Organização up ${runId}`, level: 'with_reminder' },
        pending: false,
        read: false,
      }),
    );
    expect(center).toContainEqual(
      expect.objectContaining({ action: 'award_badge', details: { skill_name: `Organização up ${runId}`, badge: 'path_opened' } }),
    );
    expect(await badgesOf(lia.profileId)).toEqual(
      expect.arrayContaining([
        { type: 'first_task', skill_id: null },
        { type: 'path_opened', skill_id: skill },
      ]),
    );
  });

  it('3 of 4 is not enough: the level stays, with no notice', async () => {
    const lia = await newChild('not-up');
    const skill = await fixtures.createSkill('Not up');
    const taskId = await fixtures.createTask({ childId: lia.profileId, skills: [{ skillId: skill, primary: true }] });
    for (const day of [-5, -4]) await history(taskId, lia.profileId, day, 'reminded', skill);
    for (const day of [-3, -2]) await history(taskId, lia.profileId, day, 'helped', skill);
    await startAndComplete(lia.client, await fixtures.createOccurrence(taskId, { childId: lia.profileId }));
    expect((await levelOf(lia.profileId, skill))?.level).toBe('with_help');
    expect((await noticesOf(lia.profileId)).map((notice) => notice.action)).not.toContain('level_up');
  });

  it('a secondary skill counts half: ten half footprints fill the window', async () => {
    const lia = await newChild('half');
    const main = await fixtures.createSkill('Main half');
    const skill = await fixtures.createSkill('Secondary half');
    const taskId = await fixtures.createTask({
      childId: lia.profileId,
      skills: [
        { skillId: main, primary: true },
        { skillId: skill, primary: false },
      ],
    });
    // Nine half footprints (4.5): 7 reminded and 2 helped. Not a full window yet.
    for (let day = -9; day <= -3; day++) await history(taskId, lia.profileId, day, 'reminded', skill, 0.5);
    for (const day of [-2, -1]) await history(taskId, lia.profileId, day, 'helped', skill, 0.5);
    expect((await levelOf(lia.profileId, skill))?.level ?? 'with_help').toBe('with_help');

    // Today's half (after two reminders: reminded) fills it: 8 of 10 halves at with_reminder is 4 of 5.
    const occurrenceId = await fixtures.createOccurrence(taskId, { childId: lia.profileId, extra: { reminders_sent: 2 } });
    await startAndComplete(lia.client, occurrenceId);
    expect((await footprintsOf(occurrenceId)).find((footprint) => footprint.skill_id === skill)).toMatchObject({ mark: 'reminded', weight: 0.5 });
    expect((await levelOf(lia.profileId, skill))?.level).toBe('with_reminder');
    // The primary skill has one footprint only: it does not move.
    expect((await levelOf(lia.profileId, main))?.level).toBe('with_help');
  });

  it('moves down with 3 of 5 not done at the day\'s close; the badges stay', async () => {
    const lia = await newChild('down');
    const skill = await fixtures.createSkill('Organização down');
    const taskId = await fixtures.createTask({ childId: lia.profileId, skills: [{ skillId: skill, primary: true }] });
    await setLevel(lia.profileId, skill, 'with_reminder');
    const { error } = await admin.from('badges').insert({ child_id: lia.profileId, type: 'path_opened', skill_id: skill });
    if (error) throw error;
    await history(taskId, lia.profileId, -5, 'independent', skill);
    await history(taskId, lia.profileId, -4, null, skill);
    await history(taskId, lia.profileId, -3, 'reminded', skill);
    await history(taskId, lia.profileId, -2, null, skill);
    const yesterday = await fixtures.createOccurrence(taskId, { childId: lia.profileId, day: addDays(today, -1) });

    await closePastDays();
    expect((await footprintsOf(yesterday)).map((footprint) => footprint.mark)).toEqual([null]);
    expect((await levelOf(lia.profileId, skill))?.level).toBe('with_help');
    expect(await noticesOf(lia.profileId)).toContainEqual(
      expect.objectContaining({ action: 'level_down', details: { skill_name: `Organização down ${runId}`, level: 'with_help' } }),
    );
    expect(await badgesOf(lia.profileId)).toContainEqual({ type: 'path_opened', skill_id: skill });
  });
});

describe('the correction', () => {
  it('removes the footprint and recalculates from the history left: the level, the badges and the confidence stay', async () => {
    const lia = await newChild('correction');
    await admin.from('child_details').update({ auto_release_confirmation: true }).eq('profile_id', lia.profileId);
    const skill = await fixtures.createSkill('Correction');
    const skills = [{ skillId: skill, primary: true }];
    const helper = await fixtures.createTask({ childId: lia.profileId, skills });
    const guarded = await fixtures.createTask({ childId: lia.profileId, skills, needsConfirmation: true });
    await setLevel(lia.profileId, skill, 'with_reminder');
    for (const day of [-4, -3, -2, -1]) await history(helper, lia.profileId, day, 'independent', skill);

    // A wrong completion takes the skill to the top: Por conta própria, and the app releases the
    // confirmation (Confiança).
    const wrong = await fixtures.createOccurrence(helper, { childId: lia.profileId });
    await startAndComplete(lia.client, wrong);
    expect((await levelOf(lia.profileId, skill))?.level).toBe('independent');
    expect((await admin.from('tasks').select('needs_confirmation, confirmation_released_by').eq('id', guarded).single()).data).toEqual({
      needs_confirmation: false,
      confirmation_released_by: 'app',
    });

    await act(clients.ana, 'correct_occurrence', { occurrence_id: wrong, reason: 'Não estava pronta' });
    expect((await footprintsOf(wrong)).every((footprint) => footprint.removed_at !== null)).toBe(true);
    // Four footprints left: not a full window, the level does not move by itself.
    expect((await levelOf(lia.profileId, skill))?.level).toBe('independent');
    expect(await badgesOf(lia.profileId)).toEqual(
      expect.arrayContaining([
        { type: 'on_my_own', skill_id: skill },
        { type: 'trust', skill_id: null },
        { type: 'first_task', skill_id: null },
      ]),
    );
    expect((await admin.from('tasks').select('needs_confirmation').eq('id', guarded).single()).data?.needs_confirmation).toBe(false);
  });

  it('when the history left moves the level down, the confirmation the app released only becomes a suggestion', async () => {
    const lia = await newChild('correction-down');
    await admin.from('child_details').update({ auto_release_confirmation: true }).eq('profile_id', lia.profileId);
    const skill = await fixtures.createSkill('Correction down');
    const skills = [{ skillId: skill, primary: true }];
    const helper = await fixtures.createTask({ childId: lia.profileId, skills });
    const released = await fixtures.createTask({ childId: lia.profileId, skills });
    await admin.from('tasks').update({ confirmation_released_by: 'app' }).eq('id', released);
    await setLevel(lia.profileId, skill, 'independent');
    // Newest first, without today's: I, N, N, I, N (3 not done of 5).
    await history(helper, lia.profileId, -4, 'independent', skill);
    await history(helper, lia.profileId, -5, null, skill);
    await history(helper, lia.profileId, -6, null, skill);
    await history(helper, lia.profileId, -7, 'independent', skill);
    await history(helper, lia.profileId, -8, null, skill);

    // Today's independent keeps the top (2 not done of 5).
    const wrong = await fixtures.createOccurrence(helper, { childId: lia.profileId });
    await startAndComplete(lia.client, wrong);
    expect((await levelOf(lia.profileId, skill))?.level).toBe('independent');

    await act(clients.ana, 'correct_occurrence', { occurrence_id: wrong, reason: 'Não fez de verdade' });
    expect((await levelOf(lia.profileId, skill))?.level).toBe('with_reminder');
    expect((await admin.from('tasks').select('needs_confirmation, confirmation_released_by').eq('id', released).single()).data).toEqual({
      needs_confirmation: false,
      confirmation_released_by: 'app',
    });
    const center = await noticesOf(lia.profileId);
    expect(center).toContainEqual(expect.objectContaining({ action: 'suggest_restore_confirmation', task_id: released, pending: false }));
    expect(center.map((notice) => notice.action)).not.toContain('restore_confirmation');
  });
});

describe('confidence', () => {
  async function reachTop(label: string, autoRelease = false) {
    const lia = await newChild(label);
    if (autoRelease) await admin.from('child_details').update({ auto_release_confirmation: true }).eq('profile_id', lia.profileId);
    const skill = await fixtures.createSkill(`Confidence ${label}`);
    const skills = [{ skillId: skill, primary: true }];
    const helper = await fixtures.createTask({ childId: lia.profileId, skills });
    const guarded = await fixtures.createTask({ childId: lia.profileId, skills, needsConfirmation: true });
    await setLevel(lia.profileId, skill, 'with_reminder');
    for (const day of [-4, -3, -2, -1]) await history(helper, lia.profileId, day, 'independent', skill);
    await startAndComplete(lia.client, await fixtures.createOccurrence(helper, { childId: lia.profileId }));
    expect((await levelOf(lia.profileId, skill))?.level).toBe('independent');
    return { lia, skill, helper, guarded };
  }

  it('reaching the top without the option: a suggestion that waits; "Manter a conferência" answers it', async () => {
    const { lia, guarded } = await reachTop('decline');
    const suggestion = (await noticesOf(lia.profileId)).find((notice) => notice.action === 'suggest_release_confirmation');
    expect(suggestion).toMatchObject({ entity: 'task', task_id: guarded, pending: true, read: false });
    expect((await noticesOf(lia.profileId, clients.bruno)).find((notice) => notice.id === suggestion!.id)?.pending).toBe(true);

    await act(clients.ana, 'decline_confirmation_release', { task_id: guarded });
    expect((await admin.from('tasks').select('needs_confirmation').eq('id', guarded).single()).data?.needs_confirmation).toBe(true);
    const after = (await noticesOf(lia.profileId)).find((notice) => notice.id === suggestion!.id);
    expect(after).toMatchObject({ pending: false, read: true });
    // Bruno sees it answered, still unread for him.
    expect((await noticesOf(lia.profileId, clients.bruno)).find((notice) => notice.id === suggestion!.id)).toMatchObject({
      pending: false,
      read: false,
    });
    expectRuleError((await call(clients.bruno, 'decline_confirmation_release', { task_id: guarded })).error, 'invalid_transition');
    expect(await badgesOf(lia.profileId)).not.toContainEqual({ type: 'trust', skill_id: null });
  });

  it('"Liberar a conferência": the task stops asking, Confiança, and the suggestion is answered', async () => {
    const { lia, guarded } = await reachTop('accept');
    await act(clients.ana, 'accept_confirmation_release', { task_id: guarded });
    expect((await admin.from('tasks').select('needs_confirmation, confirmation_released_by').eq('id', guarded).single()).data).toEqual({
      needs_confirmation: false,
      confirmation_released_by: 'suggestion',
    });
    expect((await noticesOf(lia.profileId)).find((notice) => notice.action === 'suggest_release_confirmation')).toMatchObject({
      pending: false,
      read: true,
    });
    expect(await noticesOf(lia.profileId)).toContainEqual(expect.objectContaining({ action: 'award_badge', details: { badge: 'trust' } }));
    expectRuleError((await call(clients.ana, 'decline_confirmation_release', { task_id: guarded })).error, 'invalid_transition');
  });

  it('with the option on, the app releases it; when the level falls at the day\'s close, it comes back with a notice', async () => {
    const { lia, skill, helper, guarded } = await reachTop('auto', true);
    expect((await admin.from('tasks').select('needs_confirmation, confirmation_released_by').eq('id', guarded).single()).data).toEqual({
      needs_confirmation: false,
      confirmation_released_by: 'app',
    });
    expect(await badgesOf(lia.profileId)).toContainEqual({ type: 'trust', skill_id: null });
    expect((await noticesOf(lia.profileId)).map((notice) => notice.action)).not.toContain('suggest_release_confirmation');

    // Two days not done newer than today's (as their closes leave them), and yesterday's still open:
    // the day's close makes it the third not done of the latest five (N, N, I today, N, I).
    for (const day of [1, 2]) await history(helper, lia.profileId, day, null, skill);
    const another = await fixtures.createTask({ childId: lia.profileId, skills: [{ skillId: skill, primary: true }] });
    await fixtures.createOccurrence(another, { childId: lia.profileId, day: addDays(today, -1) });
    await closePastDays();
    expect((await levelOf(lia.profileId, skill))?.level).toBe('with_reminder');
    expect((await admin.from('tasks').select('needs_confirmation, confirmation_released_by').eq('id', guarded).single()).data).toEqual({
      needs_confirmation: true,
      confirmation_released_by: null,
    });
    const actions = (await noticesOf(lia.profileId)).map((notice) => notice.action);
    expect(actions).toEqual(expect.arrayContaining(['release_confirmation', 'restore_confirmation', 'level_down']));
    expect(await badgesOf(lia.profileId)).toContainEqual({ type: 'trust', skill_id: null });
  });
});

describe('badges', () => {
  it('are earned once per child, type and skill: the index, and a single notice each', async () => {
    const lia = await newChild('once');
    for (let count = 0; count < 2; count++) {
      const taskId = await fixtures.createTask({ childId: lia.profileId });
      await startAndComplete(lia.client, await fixtures.createOccurrence(taskId, { childId: lia.profileId }));
    }
    expect((await badgesOf(lia.profileId)).filter((badge) => badge.type === 'first_task')).toHaveLength(1);
    const firstTaskNotices = (await noticesOf(lia.profileId)).filter((notice) => notice.details.badge === 'first_task');
    expect(firstTaskNotices).toHaveLength(1);

    const again = await admin.from('badges').insert({ child_id: lia.profileId, type: 'first_task', skill_id: null });
    expect(again.error?.code).toBe(UNIQUE_VIOLATION);
    // The same type on two skills: two badges.
    const one = await fixtures.createSkill('Badge one');
    const two = await fixtures.createSkill('Badge two');
    for (const skillId of [one, two]) {
      const { error } = await admin.from('badges').insert({ child_id: lia.profileId, type: 'on_my_own', skill_id: skillId });
      expect(error).toBeNull();
    }
  });

  it('every type of the core exists in the database, the later blocks\' included', async () => {
    const lia = await newChild('types');
    const skill = await fixtures.createSkill('Badge types');
    for (const type of BADGE_TYPES) {
      const skillId = (SKILL_BADGE_TYPES as readonly string[]).includes(type) ? skill : null;
      const { error } = await admin.from('badges').insert({ child_id: lia.profileId, type, skill_id: skillId });
      expect(error).toBeNull();
    }
    // A skill's badge needs its skill; the others have none.
    const without = await admin.from('badges').insert({ child_id: lia.profileId, type: 'path_opened', skill_id: null });
    expect(without.error?.code).toBe(CHECK_VIOLATION);
    const withSkill = await admin.from('badges').insert({ child_id: lia.profileId, type: 'focus', skill_id: skill });
    expect(withSkill.error?.code).toBe(CHECK_VIOLATION);
    expect(await badgesOf(lia.profileId)).toHaveLength(BADGE_TYPES.length);
  });

  it('Concentração: the focus mode until the end of the suggested time, once', async () => {
    const lia = await newChild('focus');
    const timed = await fixtures.createTask({ childId: lia.profileId });
    await admin.from('tasks').update({ timer_minutes: 10 }).eq('id', timed);
    const occurrenceId = await fixtures.createOccurrence(timed, { childId: lia.profileId });

    expectRuleError((await call(lia.client, 'finish_focus', { occurrence_id: occurrenceId })).error, 'invalid_transition');
    await act(lia.client, 'start_occurrence', { occurrence_id: occurrenceId });
    expectRuleError((await call(clients.ana, 'finish_focus', { occurrence_id: occurrenceId })).error, 'not_allowed_for_actor');
    expectRuleError((await call(clients.otherChild, 'finish_focus', { occurrence_id: occurrenceId })).error, 'not_found');
    expect(await act<boolean>(lia.client, 'finish_focus', { occurrence_id: occurrenceId })).toBe(true);
    expect(await act<boolean>(lia.client, 'finish_focus', { occurrence_id: occurrenceId })).toBe(false);
    expect(await badgesOf(lia.profileId)).toEqual([{ type: 'focus', skill_id: null }]);

    // Without a suggested time there is no end to reach.
    const untimed = await fixtures.createOccurrence(await fixtures.createTask({ childId: lia.profileId }), { childId: lia.profileId });
    await act(lia.client, 'start_occurrence', { occurrence_id: untimed });
    expectRuleError((await call(lia.client, 'finish_focus', { occurrence_id: untimed })).error, 'invalid_transition');
  });

  it('Concentração in "Usar como": the guardian earns it for the child', async () => {
    const lia = await newChild('focus-acting');
    const timed = await fixtures.createTask({ childId: lia.profileId });
    await admin.from('tasks').update({ timer_minutes: 5 }).eq('id', timed);
    const occurrenceId = await fixtures.createOccurrence(timed, { childId: lia.profileId });
    await act(lia.client, 'start_occurrence', { occurrence_id: occurrenceId });
    const earned = await act<boolean>(clients.ana, 'act_as_child', {
      child_id: lia.profileId,
      action: 'finish_focus',
      args: { occurrence_id: occurrenceId },
    });
    expect(earned).toBe(true);
    expect(await badgesOf(lia.profileId)).toEqual([{ type: 'focus', skill_id: null }]);
  });

  it('turning into a teen keeps the levels, the footprints and the badges', async () => {
    const lia = await newChild('teen-turn');
    const skill = await fixtures.createSkill('Teen turn');
    const taskId = await fixtures.createTask({ childId: lia.profileId, skills: [{ skillId: skill, primary: true }] });
    await setLevel(lia.profileId, skill, 'with_reminder');
    const done = await fixtures.createOccurrence(taskId, { childId: lia.profileId });
    await startAndComplete(lia.client, done);
    const before = { level: await levelOf(lia.profileId, skill), footprints: await footprintsOf(done), badges: await badgesOf(lia.profileId) };

    const { error } = await admin.from('child_details').update({ mode: 'teen' }).eq('profile_id', lia.profileId);
    expect(error).toBeNull();
    expect({ level: await levelOf(lia.profileId, skill), footprints: await footprintsOf(done), badges: await badgesOf(lia.profileId) }).toEqual(
      before,
    );
  });
});

describe('isolation', () => {
  it('another family sees nothing of these levels, badges and footprints, and cannot answer a suggestion', async () => {
    const lia = await newChild('isolation');
    const skill = await fixtures.createSkill('Isolation');
    const skills = [{ skillId: skill, primary: true }];
    const helper = await fixtures.createTask({ childId: lia.profileId, skills });
    const guarded = await fixtures.createTask({ childId: lia.profileId, skills, needsConfirmation: true });
    await setLevel(lia.profileId, skill, 'with_reminder');
    for (const day of [-4, -3, -2, -1]) await history(helper, lia.profileId, day, 'independent', skill);
    const done = await fixtures.createOccurrence(helper, { childId: lia.profileId });
    await startAndComplete(lia.client, done);
    expect((await noticesOf(lia.profileId)).some((notice) => notice.pending)).toBe(true);

    const theirs = await notices(clients.otherGuardian);
    expect(theirs.filter((notice) => notice.child_id === lia.profileId)).toEqual([]);
    for (const table of ['badges', 'footprints', 'child_skills'] as const) {
      const { data } = await clients.otherGuardian.from(table).select('child_id').eq('child_id', lia.profileId);
      expect(data).toEqual([]);
    }
    expectRuleError((await call(clients.otherGuardian, 'accept_confirmation_release', { task_id: guarded })).error, 'not_found');
    expectRuleError((await call(clients.otherGuardian, 'decline_confirmation_release', { task_id: guarded })).error, 'not_found');
    // A sibling does not read them either, and a child cannot answer for the guardians.
    const sibling = await newChild('isolation-sibling');
    expect((await sibling.client.from('badges').select('id').eq('child_id', lia.profileId)).data).toEqual([]);
    expectRuleError((await call(lia.client, 'decline_confirmation_release', { task_id: guarded })).error, 'not_allowed_for_actor');
    expectRuleError((await call(lia.client, 'list_system_notices', {})).error, 'not_allowed_for_actor');
    // Their own badge stays theirs.
    const theirTask = await otherFixtures.createTask({ childId: otherChild.profileId });
    await startAndComplete(clients.otherChild, await otherFixtures.createOccurrence(theirTask, { childId: otherChild.profileId }));
    expect((await notices(clients.otherGuardian)).map((notice) => notice.details.badge)).toContain('first_task');
    expect((await notices()).filter((notice) => notice.child_id === otherChild.profileId)).toEqual([]);
  });
});
