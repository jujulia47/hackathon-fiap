// Integration tests for saving tasks, task status, today's occurrence and the confirmation
// automation. They run against the local Supabase.
import { addDays, dayOfWeek, DEFAULT_RULES_CONFIG, DEFAULT_SKILL_KEY_BY_CATEGORY, DEFAULT_SKILLS, TASK_CATEGORIES } from '@hackathon/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  act,
  call,
  createTimezoneFamily,
  expectRuleError,
  minutesFromNow,
  occurrenceFixtures,
  timezone,
  today,
  type Occurrence,
} from './occurrence-fixtures';
import { admin, cleanup, createChild, createGuardian, insertRow, runId, signIn, type TestProfile } from './support';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const todayDow = dayOfWeek(today);

interface Task {
  id: string;
  version: number;
  title: string;
  needs_confirmation: boolean;
  confirmation_released_by: string | null;
  updated_by: string | null;
}

let family: { familyId: string; ana: TestProfile; bruno: TestProfile; caio: TestProfile; dani: TestProfile };
let otherSkillId: string;
const clients = {} as Record<'ana' | 'bruno' | 'caio' | 'dani', SupabaseClient>;
const defaultSkills = new Map<string, string>();
let anaName: string;

const { createSkill, createOccurrence } = occurrenceFixtures(() => ({
  familyId: family.familyId,
  guardianProfileId: family.ana.profileId,
  defaultChildId: family.caio.profileId,
}));

/** "YYYY-MM-DD HH:mm" in the family's timezone. */
const localDateTime = (iso: string) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));

function taskJson(child: TestProfile, fields: Record<string, unknown> = {}) {
  return {
    child_id: child.profileId,
    title: 'Arrumar a mochila',
    icon: 'backpack',
    category: 'school',
    crystals: 3,
    days_of_week: EVERY_DAY,
    time_of_day: '20:00',
    ...fields,
  };
}

const saveTask = (client: SupabaseClient, task: Record<string, unknown>, expectedVersion?: number) =>
  act<Task>(client, 'save_task', { task, expected_version: expectedVersion ?? null });

async function occurrencesOf(taskId: string): Promise<Occurrence[]> {
  const { data, error } = await admin.from('occurrences').select('*').eq('task_id', taskId).order('day');
  if (error) throw error;
  return data as Occurrence[];
}

async function todayOccurrence(taskId: string): Promise<Occurrence> {
  const occurrence = (await occurrencesOf(taskId)).find((row) => row.day === today);
  if (!occurrence) throw new Error(`No occurrence today for task ${taskId}`);
  return occurrence;
}

async function taskRow(taskId: string): Promise<Task> {
  const { data, error } = await admin.from('tasks').select('*').eq('id', taskId).single();
  if (error) throw error;
  return data as Task;
}

async function taskAlerts(taskId: string) {
  const { data, error } = await admin.from('alerts').select('kind').eq('task_id', taskId).order('created_at');
  if (error) throw error;
  return data.map((alert) => alert.kind);
}

beforeAll(async () => {
  const familyId = await createTimezoneFamily(`Tasks mgmt family ${runId}`);
  family = {
    familyId,
    ana: await createGuardian(familyId, 'tm-ana'),
    bruno: await createGuardian(familyId, 'tm-bruno'),
    caio: await createChild(familyId, 'tm-caio', 'child'),
    dani: await createChild(familyId, 'tm-dani', 'child'),
  };
  for (const person of ['ana', 'bruno', 'caio', 'dani'] as const) {
    clients[person] = await signIn(family[person].email);
  }

  const defaults = await admin.from('skills').select('id, key').is('family_id', null);
  if (defaults.error) throw defaults.error;
  for (const skill of defaults.data) defaultSkills.set(skill.key, skill.id);

  const names = await admin.from('profiles').select('display_name').eq('id', family.ana.profileId).single();
  anaName = names.data?.display_name as string;

  const otherFamilyId = await createTimezoneFamily(`Tasks mgmt other ${runId}`);
  const otherSkill = await insertRow('skills', {
    family_id: otherFamilyId,
    name: `Other skill ${runId}`,
    icon: 'star',
    description: 'Other family',
    modes: ['child', 'teen'],
  });
  otherSkillId = otherSkill.id;
});

afterAll(cleanup);

describe('default skills', () => {
  it('the keys and modes are the ones the core lists (DEFAULT_SKILLS)', async () => {
    const { data, error } = await admin.from('skills').select('key, modes').is('family_id', null);
    if (error) throw error;
    const sortByKey = <T extends { key: string | null }>(rows: readonly T[]) => [...rows].sort((a, b) => String(a.key).localeCompare(String(b.key)));
    expect(sortByKey(data).map((row) => ({ key: row.key, modes: [...row.modes].sort() }))).toEqual(
      sortByKey(DEFAULT_SKILLS).map((skill) => ({ key: skill.key, modes: [...skill.modes].sort() })),
    );
  });
});

describe('skills key', () => {
  it('the six default skills have their key', () => {
    expect([...defaultSkills.keys()].sort()).toEqual(['home', 'money', 'organization', 'school', 'self_care', 'time']);
  });
});

describe('today occurrence when saving', () => {
  it('a recurring task with today in its days gets today’s occurrence with the task values', async () => {
    const task = await saveTask(
      clients.ana,
      taskJson(family.caio, {
        title: '  Escovar os dentes  ',
        category: 'self_care',
        crystals: 4,
        days_of_week: [todayDow],
        steps: [' Pegar a escova ', 'Escovar'],
      }),
    );
    expect(task.version).toBe(1);
    expect(task.title).toBe('Escovar os dentes');

    const [occurrence, ...others] = await occurrencesOf(task.id);
    expect(others).toEqual([]);
    expect(occurrence).toMatchObject({ day: today, status: 'todo', crystals: 4, needs_confirmation: false });
    expect(localDateTime(occurrence?.scheduled_at as string)).toBe(`${today} 20:00`);

    // Primary skill from the category, active for the child.
    const skills = await admin.from('task_skills').select('skill_id, is_primary').eq('task_id', task.id);
    expect(skills.data).toEqual([{ skill_id: defaultSkills.get('self_care'), is_primary: true }]);
    const childSkill = await admin
      .from('child_skills')
      .select('active, level')
      .eq('child_id', family.caio.profileId)
      .eq('skill_id', defaultSkills.get('self_care') as string)
      .single();
    expect(childSkill.data).toEqual({ active: true, level: 'with_help' });

    const steps = await admin.from('task_steps').select('position, text').eq('task_id', task.id).order('position');
    expect(steps.data).toEqual([
      { position: 0, text: 'Pegar a escova' },
      { position: 1, text: 'Escovar' },
    ]);
  });

  it('a recurring task without today in its days gets no occurrence', async () => {
    const task = await saveTask(clients.ana, taskJson(family.caio, { days_of_week: [(todayDow + 1) % 7] }));
    expect(await occurrencesOf(task.id)).toEqual([]);
  });

  it('a one-off task gets one occurrence on its future due date', async () => {
    const dueDate = addDays(today, 3);
    const task = await saveTask(clients.ana, taskJson(family.caio, { days_of_week: [], due_date: dueDate }));
    const occurrences = await occurrencesOf(task.id);
    expect(occurrences.map((row) => row.day)).toEqual([dueDate]);
  });

  it('without skills, each category gets the default skill the core lists (DEFAULT_SKILL_KEY_BY_CATEGORY)', async () => {
    const saved = await Promise.all(TASK_CATEGORIES.map((category) => saveTask(clients.ana, taskJson(family.caio, { category }))));
    const rows = await admin.from('task_skills').select('task_id, skill_id, is_primary').in('task_id', saved.map((task) => task.id));
    if (rows.error) throw rows.error;
    const keyOf = new Map([...defaultSkills].map(([key, id]) => [id, key]));
    const byCategory = Object.fromEntries(
      TASK_CATEGORIES.map((category, index) => {
        const skills = rows.data.filter((row) => row.task_id === saved[index]!.id);
        expect(skills).toHaveLength(1);
        expect(skills[0]!.is_primary).toBe(true);
        return [category, keyOf.get(skills[0]!.skill_id)];
      }),
    );
    expect(byCategory).toEqual(DEFAULT_SKILL_KEY_BY_CATEGORY);
  });

  it('category leisure maps to the time skill, family to home', async () => {
    const leisure = await saveTask(clients.ana, taskJson(family.caio, { category: 'leisure' }));
    const familyTask = await saveTask(clients.ana, taskJson(family.caio, { category: 'family' }));
    const rows = await admin.from('task_skills').select('task_id, skill_id').in('task_id', [leisure.id, familyTask.id]);
    const byTask = Object.fromEntries((rows.data ?? []).map((row) => [row.task_id, row.skill_id]));
    expect(byTask).toEqual({ [leisure.id]: defaultSkills.get('time'), [familyTask.id]: defaultSkills.get('home') });
  });
});

describe('validation', () => {
  const invalid = async (fields: Record<string, unknown>) => {
    const { error } = await call(clients.ana, 'save_task', { task: taskJson(family.caio, fields) });
    expectRuleError(error, 'invalid_input');
  };
  const skill = (key: string, primary = false) => ({ skill_id: defaultSkills.get(key), is_primary: primary });

  it('rejects a skill of another mode or of another family', async () => {
    await invalid({ skills: [skill('money', true)] });
    await invalid({ skills: [{ skill_id: otherSkillId, is_primary: true }] });
  });

  // The limits come from rules_config(), the same numbers as DEFAULT_RULES_CONFIG (ADR-016).
  const { taskTitleMaxLength, taskStepsMax, taskStepMaxLength, crystalsMax, taskSkillsMax, timerMinutesMax } = DEFAULT_RULES_CONFIG;

  it(`suggested time: accepts ${timerMinutesMax} minutes, rejects one more and 0`, async () => {
    const task = await saveTask(clients.ana, taskJson(family.caio, { timer_minutes: timerMinutesMax }));
    expect(task).toMatchObject({ timer_minutes: timerMinutesMax });
    await invalid({ timer_minutes: timerMinutesMax + 1 });
    await invalid({ timer_minutes: 0 });
  });

  it(`rejects 0 or more than ${taskSkillsMax} skills, and two primary skills`, async () => {
    await invalid({ skills: [] });
    await invalid({
      skills: [skill('school', true), skill('home'), skill('time'), skill('organization')].slice(0, taskSkillsMax + 1),
    });
    await invalid({ skills: [skill('school', true), skill('home', true)] });
  });

  it('accepts every limit exactly', async () => {
    const task = await saveTask(
      clients.ana,
      taskJson(family.caio, {
        title: 'a'.repeat(taskTitleMaxLength),
        crystals: crystalsMax,
        steps: Array.from({ length: taskStepsMax }, () => 'b'.repeat(taskStepMaxLength)),
        skills: [skill('school', true), skill('home'), skill('time'), skill('organization')].slice(0, taskSkillsMax),
      }),
    );
    expect(task.title).toHaveLength(taskTitleMaxLength);
  });

  it('rejects one past each limit, and wrong types', async () => {
    await invalid({ title: 'a'.repeat(taskTitleMaxLength + 1) });
    await invalid({ title: '   ' });
    await invalid({ crystals: crystalsMax + 1 });
    await invalid({ crystals: -1 });
    await invalid({ steps: Array.from({ length: taskStepsMax + 1 }, (_, index) => `Step ${index}`) });
    await invalid({ steps: ['a'.repeat(taskStepMaxLength + 1)] });
    await invalid({ time_of_day: 'late' });
    await invalid({ category: 'chores' });
  });

  it('rejects the table checks: both days and a due date', async () => {
    await invalid({ due_date: addDays(today, 2) });
  });
});

describe('version_conflict', () => {
  it('the second guardian saving version 1 gets the detail with who changed it', async () => {
    const created = await saveTask(clients.ana, taskJson(family.caio, { title: 'Arrumar a cama', steps: ['Esticar'] }));
    // Ana and Bruno both read version 1. Ana saves first.
    const byAna = await saveTask(
      clients.ana,
      taskJson(family.caio, { id: created.id, title: 'Arrumar a cama direitinho', steps: ['Esticar'] }),
      1,
    );
    expect(byAna.version).toBe(2);
    expect(byAna.updated_by).toBe(family.ana.profileId);

    const { error } = await call(clients.bruno, 'save_task', {
      task: taskJson(family.caio, { id: created.id, title: 'Arrumar a cama (Bruno)' }),
      expected_version: 1,
    });
    expectRuleError(error, 'version_conflict');
    const detail = JSON.parse(error?.details ?? '{}');
    expect(detail).toMatchObject({
      current_version: 2,
      updated_by: family.ana.profileId,
      updated_by_name: anaName,
      task: { id: created.id, title: 'Arrumar a cama direitinho', steps: ['Esticar'] },
    });
    expect(detail.updated_at).toBeTruthy();
    expect(detail.task.skills).toEqual([{ skill_id: defaultSkills.get('school'), is_primary: true }]);
  });

  it('an update without expected_version is invalid_input', async () => {
    const created = await saveTask(clients.ana, taskJson(family.caio));
    const { error } = await call(clients.ana, 'save_task', { task: taskJson(family.caio, { id: created.id }) });
    expectRuleError(error, 'invalid_input');
  });
});

describe('editing keeps what already happened', () => {
  it('scenario A: changing the time on Thursday keeps Wednesday and moves today', async () => {
    const task = await saveTask(clients.ana, taskJson(family.caio, { title: 'Ler 15 minutos' }));
    // Wednesday was closed as not done (by the day close, simulated here).
    const wednesdayId = await createOccurrence(task.id, { day: addDays(today, -1), finished: { status: 'not_done' } });
    const wednesdayBefore = (await occurrencesOf(task.id)).find((row) => row.id === wednesdayId);

    await saveTask(clients.ana, taskJson(family.caio, { id: task.id, title: 'Ler 15 minutos', time_of_day: '19:00' }), 1);

    const wednesdayAfter = (await occurrencesOf(task.id)).find((row) => row.id === wednesdayId);
    expect(wednesdayAfter).toMatchObject({ status: 'not_done', scheduled_at: wednesdayBefore?.scheduled_at });
    const thursday = await todayOccurrence(task.id);
    expect(thursday.status).toBe('todo');
    expect(localDateTime(thursday.scheduled_at)).toBe(`${today} 19:00`);
  });

  it('new crystals do not change an occurrence in progress', async () => {
    const task = await saveTask(clients.ana, taskJson(family.caio, { crystals: 5 }));
    await act(clients.caio, 'start_occurrence', { occurrence_id: (await todayOccurrence(task.id)).id });
    await saveTask(clients.ana, taskJson(family.caio, { id: task.id, crystals: 8 }), 1);
    expect(await todayOccurrence(task.id)).toMatchObject({ status: 'in_progress', crystals: 5 });
  });

  it('a postponed occurrence keeps its time when the task time changes', async () => {
    const task = await saveTask(clients.ana, taskJson(family.caio, { crystals: 2 }));
    const postponedTo = minutesFromNow(30);
    const postponed = await act(clients.caio, 'postpone_occurrence', {
      occurrence_id: (await todayOccurrence(task.id)).id,
      new_time: postponedTo,
    });

    await saveTask(clients.ana, taskJson(family.caio, { id: task.id, crystals: 4, time_of_day: '21:00' }), 1);
    const after = await todayOccurrence(task.id);
    expect(new Date(after.scheduled_at).getTime()).toBe(new Date(postponed.scheduled_at).getTime());
    expect(after).toMatchObject({ status: 'todo', crystals: 4 });
  });

  it('removing today from the days cancels today’s todo occurrence', async () => {
    const task = await saveTask(clients.ana, taskJson(family.caio));
    await saveTask(clients.ana, taskJson(family.caio, { id: task.id, days_of_week: [(todayDow + 1) % 7] }), 1);
    expect((await todayOccurrence(task.id)).status).toBe('canceled');
  });
});

describe('set_task_status', () => {
  it('pausing cancels today’s todo occurrence and keeps one in progress', async () => {
    const waiting = await saveTask(clients.ana, taskJson(family.caio));
    const started = await saveTask(clients.ana, taskJson(family.caio));
    await act(clients.caio, 'start_occurrence', { occurrence_id: (await todayOccurrence(started.id)).id });

    for (const task of [waiting, started]) {
      const paused = await act<Task>(clients.ana, 'set_task_status', {
        task_id: task.id,
        status: 'paused',
        expected_version: 1,
      });
      expect(paused.version).toBe(2);
    }
    const canceled = await todayOccurrence(waiting.id);
    expect(canceled.status).toBe('canceled');
    expect((await todayOccurrence(started.id)).status).toBe('in_progress');

    const audit = await admin.from('audit_log').select('actor_id, action').eq('entity_id', canceled.id).single();
    expect(audit.data).toEqual({ actor_id: family.ana.profileId, action: 'cancel' });
  });

  it('canceled is final, and a stale version is a conflict', async () => {
    const task = await saveTask(clients.ana, taskJson(family.caio));
    const stale = await call(clients.ana, 'set_task_status', { task_id: task.id, status: 'paused', expected_version: 7 });
    expectRuleError(stale.error, 'version_conflict');

    await act(clients.ana, 'set_task_status', { task_id: task.id, status: 'canceled', expected_version: 1 });
    const again = await call(clients.ana, 'set_task_status', { task_id: task.id, status: 'active', expected_version: 2 });
    expectRuleError(again.error, 'invalid_transition');
    const edit = await call(clients.ana, 'save_task', { task: taskJson(family.caio, { id: task.id }), expected_version: 2 });
    expectRuleError(edit.error, 'invalid_transition');
  });
});

describe('confirmation automation', () => {
  /**
   * Takes the child's level in the skill from with_reminder to independent: 4 independent
   * footprints in the history, then the child completes today's occurrence of the helper task.
   */
  async function reachIndependent(child: TestProfile, client: SupabaseClient, skillId: string, helperId: string) {
    const { error } = await admin
      .from('child_skills')
      .update({ level: 'with_reminder' })
      .eq('child_id', child.profileId)
      .eq('skill_id', skillId);
    if (error) throw error;
    for (const day of [-5, -4, -3, -2]) {
      await createOccurrence(helperId, {
        childId: child.profileId,
        day: addDays(today, day),
        finished: { status: 'done', mark: 'independent', footprints: [{ skillId, weight: 1 }] },
      });
    }
    const occurrenceId = (await todayOccurrence(helperId)).id;
    await act(client, 'start_occurrence', { occurrence_id: occurrenceId });
    await act(client, 'complete_occurrence', { occurrence_id: occurrenceId });
    expect((await admin.from('child_skills').select('level').eq('child_id', child.profileId).eq('skill_id', skillId).single()).data?.level).toBe('independent');
  }

  async function completeOn(child: TestProfile, client: SupabaseClient, taskId: string, day: number) {
    const occurrenceId = await createOccurrence(taskId, { childId: child.profileId, day: addDays(today, day) });
    await act(client, 'start_occurrence', { occurrence_id: occurrenceId });
    await act(client, 'complete_occurrence', { occurrence_id: occurrenceId });
  }

  const withSkill = (child: TestProfile, skillId: string, fields: Record<string, unknown> = {}) =>
    taskJson(child, { skills: [{ skill_id: skillId, is_primary: true }], ...fields });

  it('without auto release: one suggestion, then accepting releases it with trust', async () => {
    const skill = await createSkill('Caio confirmation');
    const helper = await saveTask(clients.ana, withSkill(family.caio, skill, { crystals: 0 }));
    const task = await saveTask(clients.ana, withSkill(family.caio, skill, { needs_confirmation: true }));

    await reachIndependent(family.caio, clients.caio, skill, helper.id);
    expect(await taskAlerts(task.id)).toEqual(['confirmation_release_suggested']);
    expect((await taskRow(task.id)).needs_confirmation).toBe(true);

    // Another completion at the same level does not repeat the suggestion.
    await completeOn(family.caio, clients.caio, helper.id, 1);
    expect(await taskAlerts(task.id)).toEqual(['confirmation_release_suggested']);

    const accepted = await act<Task>(clients.ana, 'accept_confirmation_release', { task_id: task.id });
    expect(accepted).toMatchObject({ needs_confirmation: false, confirmation_released_by: 'suggestion', version: 2 });
    const badges = await admin.from('badges').select('type').eq('child_id', family.caio.profileId);
    expect(badges.data).toContainEqual({ type: 'trust' });
    expect((await todayOccurrence(task.id)).needs_confirmation).toBe(false);

    const again = await call(clients.ana, 'accept_confirmation_release', { task_id: task.id });
    expectRuleError(again.error, 'invalid_transition');
  });

  it('accepting without the skill at independent is invalid_transition', async () => {
    const task = await saveTask(clients.ana, taskJson(family.caio, { needs_confirmation: true }));
    const { error } = await call(clients.ana, 'accept_confirmation_release', { task_id: task.id });
    expectRuleError(error, 'invalid_transition');
  });

  it('with auto release the app releases it, and leaving independent restores it', async () => {
    const dani = family.dani;
    const { error } = await admin
      .from('child_details')
      .update({ auto_release_confirmation: true })
      .eq('profile_id', dani.profileId);
    if (error) throw error;

    const skill = await createSkill('Dani confirmation');
    const helper = await saveTask(clients.ana, withSkill(dani, skill, { crystals: 0 }));
    const byApp = await saveTask(clients.ana, withSkill(dani, skill, { needs_confirmation: true }));
    // Released by the guardians: created with confirmation, then turned off by hand.
    const byGuardians = await saveTask(clients.ana, withSkill(dani, skill, { needs_confirmation: true }));
    const releasedByGuardians = await saveTask(
      clients.ana,
      withSkill(dani, skill, { id: byGuardians.id, needs_confirmation: false }),
      1,
    );
    expect(releasedByGuardians.confirmation_released_by).toBe('guardians');
    // Created without confirmation: the automation never touches it.
    const never = await saveTask(clients.ana, withSkill(dani, skill, { needs_confirmation: false }));

    await reachIndependent(dani, clients.dani, skill, helper.id);
    expect(await taskRow(byApp.id)).toMatchObject({
      needs_confirmation: false,
      confirmation_released_by: 'app',
      version: 2,
      updated_by: null,
    });
    expect(await taskAlerts(byApp.id)).toEqual(['confirmation_released']);
    expect((await todayOccurrence(byApp.id)).needs_confirmation).toBe(false);
    const audit = await admin
      .from('audit_log')
      .select('actor_id')
      .eq('entity_id', byApp.id)
      .eq('action', 'release_confirmation')
      .single();
    expect(audit.data).toEqual({ actor_id: null });

    // Released by a suggestion (set directly here; the acceptance flow is tested above).
    const bySuggestion = await saveTask(clients.ana, withSkill(dani, skill, { needs_confirmation: false }));
    await admin.from('tasks').update({ confirmation_released_by: 'suggestion' }).eq('id', bySuggestion.id);

    // Leaving independent: 3 not_done in the latest 5.
    for (const day of [2, 3, 4]) {
      await createOccurrence(helper.id, { childId: dani.profileId, day: addDays(today, day), finished: { status: 'not_done' } });
    }
    await completeOn(dani, clients.dani, helper.id, 5);
    expect((await admin.from('child_skills').select('level').eq('child_id', dani.profileId).eq('skill_id', skill).single()).data?.level).toBe('with_reminder');

    for (const restored of [byApp, bySuggestion]) {
      expect(await taskRow(restored.id)).toMatchObject({ needs_confirmation: true, confirmation_released_by: null });
      expect((await taskAlerts(restored.id)).at(-1)).toBe('confirmation_restored');
      expect((await todayOccurrence(restored.id)).needs_confirmation).toBe(true);
    }
    expect(await taskRow(byGuardians.id)).toMatchObject({
      needs_confirmation: false,
      confirmation_released_by: 'guardians',
    });
    expect(await taskAlerts(byGuardians.id)).toEqual(['confirmation_restore_suggested']);
    expect(await taskRow(never.id)).toMatchObject({ needs_confirmation: false, confirmation_released_by: null });
    expect(await taskAlerts(never.id)).toEqual([]);
  });
});

describe('children cannot manage tasks', () => {
  it('cannot save a task or change its status', async () => {
    const saved = await call(clients.caio, 'save_task', { task: taskJson(family.caio) });
    expectRuleError(saved.error, 'not_allowed_for_actor');

    const task = await saveTask(clients.ana, taskJson(family.caio));
    const status = await call(clients.caio, 'set_task_status', {
      task_id: task.id,
      status: 'paused',
      expected_version: 1,
    });
    expectRuleError(status.error, 'not_allowed_for_actor');
  });
});
