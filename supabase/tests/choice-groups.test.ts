// Integration tests for "Eu escolho" (B4-4): save_choice_group and remove_choice_group (guardians),
// choose_option and set_order (the child, also a teen), the start of an option before a choice,
// the day close of a group without a choice, and who reads the group days (RLS).
import { addDays } from '@hackathon/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, createTimezoneFamily, expectRuleError, today, type Occurrence } from './occurrence-fixtures';
import { admin, cleanup, createChild, createGuardian, insertRow, runId, signIn, type TestProfile } from './support';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

interface Group {
  id: string;
  kind: 'order' | 'one_of_three';
  title: string;
  days_of_week: number[];
  time_of_day: string;
  status: string;
  version: number;
  options: { task_id: string; position: number }[];
}

interface GroupDay {
  id: string;
  group_id: string;
  day: string;
  chosen_occurrence_id: string | null;
  child_order: string[] | null;
  closed_at: string | null;
  version: number;
}

type Row = Occurrence & { canceled_reason: string | null; missed_choice: boolean; task_id: string };

let familyId: string;
let ana: TestProfile;
let lia: TestProfile;
let teo: TestProfile;
let otherChild: TestProfile;
const clients = {} as Record<'ana' | 'lia' | 'teo' | 'other', SupabaseClient>;

/** A task of the child, as the web creates it before putting it in a group. */
async function existingTask(childId: string, title: string): Promise<string> {
  const { data, error } = await call<{ id: string }>(clients.ana, 'save_task', {
    task: { child_id: childId, title, icon: 'star', category: 'home', days_of_week: [1], time_of_day: '07:00', crystals: 3 },
  });
  if (error) throw error;
  return data.id;
}

const newTask = (title: string, crystals = 5) => ({ task: { title, icon: 'star', category: 'home', crystals } });

async function saveGroup(group: Record<string, unknown>, expectedVersion?: number) {
  return call<Group>(clients.ana, 'save_choice_group', {
    choice_group: { days_of_week: EVERY_DAY, time_of_day: '23:00', ...group },
    ...(expectedVersion === undefined ? {} : { expected_version: expectedVersion }),
  });
}

async function created(group: Record<string, unknown>): Promise<Group> {
  const { data, error } = await saveGroup(group);
  if (error) throw error;
  return data;
}

async function todayOf(groupId: string): Promise<GroupDay> {
  const { data, error } = await admin.from('choice_group_days').select('*').eq('group_id', groupId).eq('day', today).single();
  if (error) throw error;
  return data;
}

/** Today's occurrences of the group's options, in the guardians' order. */
async function optionsOf(group: Group): Promise<Row[]> {
  const ids = [...group.options].sort((a, b) => a.position - b.position).map((option) => option.task_id);
  const { data, error } = await admin.from('occurrences').select('*').in('task_id', ids).eq('day', today);
  if (error) throw error;
  return ids.map((id) => (data as Row[]).find((row) => row.task_id === id)!);
}

async function auditCount(entityId: string): Promise<number> {
  const { count, error } = await admin.from('audit_log').select('id', { count: 'exact', head: true }).eq('entity_id', entityId);
  if (error) throw error;
  return count ?? 0;
}

beforeAll(async () => {
  familyId = await createTimezoneFamily(`Choice ${runId}`);
  ana = await createGuardian(familyId, 'choice-ana');
  lia = await createChild(familyId, 'choice-lia');
  teo = await createChild(familyId, 'choice-teo', 'teen');
  const otherFamily = await createTimezoneFamily(`Choice other ${runId}`);
  await createGuardian(otherFamily, 'choice-other');
  otherChild = await createChild(otherFamily, 'choice-other');
  clients.ana = await signIn(ana.email);
  clients.lia = await signIn(lia.email);
  clients.teo = await signIn(teo.email);
  clients.other = await signIn(otherChild.email);
});

afterAll(cleanup);

describe('save_choice_group', () => {
  it('creates a one_of_three group with new and existing tasks, on the group schedule, with today ready', async () => {
    const existing = await existingTask(lia.profileId, 'Dobrar as toalhas');
    const group = await created({
      child_id: lia.profileId,
      kind: 'one_of_three',
      title: '  Ajudar em casa  ',
      options: [newTask('Regar as plantas'), newTask('Pôr a mesa'), { task_id: existing }],
    });
    expect(group).toMatchObject({ kind: 'one_of_three', title: 'Ajudar em casa', status: 'active', version: 1, days_of_week: EVERY_DAY });
    expect(group.options.map((option) => option.position)).toEqual([0, 1, 2]);
    expect(group.options[2]!.task_id).toBe(existing);

    // Every task follows the group: days, time, no due date.
    const { data: tasks } = await admin.from('tasks').select('id, days_of_week, time_of_day, choice_group_id, status').eq('choice_group_id', group.id);
    expect(tasks).toHaveLength(3);
    for (const task of tasks!) expect(task).toMatchObject({ days_of_week: EVERY_DAY, time_of_day: '23:00:00', status: 'active' });

    const day = await todayOf(group.id);
    expect(day).toMatchObject({ chosen_occurrence_id: null, child_order: null, closed_at: null });
    expect((await optionsOf(group)).map((row) => row.status)).toEqual(['todo', 'todo', 'todo']);
  });

  it('refuses 1 or 4 options, a task twice, another child\'s task and a task of another group', async () => {
    const one = await saveGroup({ child_id: lia.profileId, kind: 'order', title: 'Sozinha', options: [newTask('Uma')] });
    expectRuleError(one.error, 'invalid_input');
    const four = await saveGroup({
      child_id: lia.profileId,
      kind: 'order',
      title: 'Quatro',
      options: [newTask('A'), newTask('B'), newTask('C'), newTask('D')],
    });
    expectRuleError(four.error, 'invalid_input');

    const mine = await existingTask(lia.profileId, 'Repetida');
    const twice = await saveGroup({ child_id: lia.profileId, kind: 'order', title: 'Duas iguais', options: [{ task_id: mine }, { task_id: mine }] });
    expectRuleError(twice.error, 'invalid_input');

    const teos = await existingTask(teo.profileId, 'Do Teo');
    const sibling = await saveGroup({ child_id: lia.profileId, kind: 'order', title: 'Do irmão', options: [{ task_id: teos }, newTask('E')] });
    expectRuleError(sibling.error, 'invalid_input');

    const grouped = await created({ child_id: lia.profileId, kind: 'order', title: 'Primeiro', options: [{ task_id: mine }, newTask('F')] });
    const stolen = await saveGroup({ child_id: lia.profileId, kind: 'order', title: 'Segundo', options: [{ task_id: grouped.options[0]!.task_id }, newTask('G')] });
    expectRuleError(stolen.error, 'invalid_input');
  });

  it('a child cannot save a group', async () => {
    const { error } = await call(clients.lia, 'save_choice_group', {
      choice_group: { child_id: lia.profileId, kind: 'order', title: 'X', days_of_week: [1], time_of_day: '08:00', options: [] },
    });
    expectRuleError(error, 'not_allowed_for_actor');
  });

  it('edits with the version: a task that leaves the group is paused; a stale version is version_conflict', async () => {
    const group = await created({ child_id: lia.profileId, kind: 'order', title: 'Depois da escola', options: [newTask('Lição'), newTask('Mochila'), newTask('Banho')] });
    const [homework, bag, bath] = group.options.map((option) => option.task_id);
    const { data: edited, error } = await saveGroup(
      { id: group.id, child_id: lia.profileId, kind: 'order', title: 'Depois da escola', time_of_day: '22:30', options: [{ task_id: bath }, { task_id: homework }] },
      group.version,
    );
    expect(error).toBeNull();
    expect(edited.version).toBe(2);
    expect(edited.options).toEqual([
      { task_id: bath, position: 0 },
      { task_id: homework, position: 1 },
    ]);
    const { data: left } = await admin.from('tasks').select('status, choice_group_id').eq('id', bag!).single();
    expect(left).toEqual({ status: 'paused', choice_group_id: null });
    const { data: moved } = await admin.from('tasks').select('time_of_day').eq('id', bath!).single();
    expect(moved!.time_of_day).toBe('22:30:00');

    const stale = await saveGroup({ id: group.id, child_id: lia.profileId, kind: 'order', title: 'Velha', options: [{ task_id: bath }, { task_id: homework }] }, 1);
    expectRuleError(stale.error, 'version_conflict');
  });

  it('editing an option in the task form keeps it in the group and on its schedule', async () => {
    const group = await created({ child_id: lia.profileId, kind: 'one_of_three', title: 'Atividade', options: [newTask('Correr'), newTask('Alongar')] });
    const taskId = group.options[0]!.task_id;
    const { data: before } = await admin.from('tasks').select('version').eq('id', taskId).single();
    const { error } = await call(clients.ana, 'save_task', {
      task: { id: taskId, child_id: lia.profileId, title: 'Correr 10 minutos', icon: 'star', category: 'home', days_of_week: [2], time_of_day: '06:00' },
      expected_version: before!.version,
    });
    expect(error).toBeNull();
    const { data: after } = await admin.from('tasks').select('title, choice_group_id, choice_position, days_of_week, time_of_day').eq('id', taskId).single();
    expect(after).toEqual({ title: 'Correr 10 minutos', choice_group_id: group.id, choice_position: 0, days_of_week: EVERY_DAY, time_of_day: '23:00:00' });
  });
});

describe('choose_option (one of three)', () => {
  let group: Group;
  let options: Row[];
  let day: GroupDay;

  beforeAll(async () => {
    group = await created({
      child_id: lia.profileId,
      kind: 'one_of_three',
      title: 'Sábado em casa',
      options: [newTask('Regar'), newTask('Mesa'), newTask('Toalhas')],
    });
    options = await optionsOf(group);
    day = await todayOf(group.id);
  });

  it('an option does not start before the choice', async () => {
    const { error } = await call(clients.lia, 'start_occurrence', { occurrence_id: options[0]!.id });
    expectRuleError(error, 'choice_required');
  });

  it('the guardian, another child of the family and a child of another family cannot choose', async () => {
    expectRuleError((await call(clients.ana, 'choose_option', { group_day_id: day.id, occurrence_id: options[0]!.id })).error, 'not_allowed_for_actor');
    expectRuleError((await call(clients.teo, 'choose_option', { group_day_id: day.id, occurrence_id: options[0]!.id })).error, 'not_found');
    expectRuleError((await call(clients.other, 'choose_option', { group_day_id: day.id, occurrence_id: options[0]!.id })).error, 'not_found');
  });

  it('an occurrence that is not an option of the group is invalid_input', async () => {
    const outside = await existingTask(lia.profileId, 'Fora do grupo');
    await admin.from('tasks').update({ days_of_week: EVERY_DAY }).eq('id', outside);
    const { data: row } = await admin.from('occurrences').select('id').eq('task_id', outside).maybeSingle();
    const occurrenceId = row?.id ?? (await insertRow('occurrences', { family_id: familyId, task_id: outside, child_id: lia.profileId, day: today, scheduled_at: new Date().toISOString(), crystals: 0, needs_confirmation: false })).id;
    expectRuleError((await call(clients.lia, 'choose_option', { group_day_id: day.id, occurrence_id: occurrenceId })).error, 'invalid_input');
  });

  it('chooses: the others leave the day as not_chosen; the same choice again changes nothing', async () => {
    const { data, error } = await call<GroupDay>(clients.lia, 'choose_option', { group_day_id: day.id, occurrence_id: options[1]!.id });
    expect(error).toBeNull();
    expect(data.chosen_occurrence_id).toBe(options[1]!.id);
    const rows = await optionsOf(group);
    expect(rows.map((row) => [row.status, row.canceled_reason])).toEqual([
      ['canceled', 'not_chosen'],
      ['todo', null],
      ['canceled', 'not_chosen'],
    ]);
    // "Eu decido" stamp on the first choice.
    const { data: badges } = await admin.from('badges').select('type').eq('child_id', lia.profileId).eq('type', 'i_decide');
    expect(badges).toHaveLength(1);

    const audits = await auditCount(day.id);
    const again = await call<GroupDay>(clients.lia, 'choose_option', { group_day_id: day.id, occurrence_id: options[1]!.id });
    expect(again.error).toBeNull();
    expect(again.data.version).toBe(data.version);
    expect(await auditCount(day.id)).toBe(audits);
  });

  it('changes the choice before starting; after the chosen one starts, choice_locked', async () => {
    const { data, error } = await call<GroupDay>(clients.lia, 'choose_option', { group_day_id: day.id, occurrence_id: options[2]!.id });
    expect(error).toBeNull();
    expect(data.chosen_occurrence_id).toBe(options[2]!.id);
    expect((await optionsOf(group)).map((row) => row.status)).toEqual(['canceled', 'canceled', 'todo']);

    const started = await call(clients.lia, 'start_occurrence', { occurrence_id: options[2]!.id });
    expect(started.error).toBeNull();
    expectRuleError((await call(clients.lia, 'choose_option', { group_day_id: day.id, occurrence_id: options[0]!.id })).error, 'choice_locked');
    // Choosing the one already started is still the same choice.
    expect((await call(clients.lia, 'choose_option', { group_day_id: day.id, occurrence_id: options[2]!.id })).error).toBeNull();
  });

  it('a teen chooses in their own group too', async () => {
    const teen = await created({ child_id: teo.profileId, kind: 'one_of_three', title: 'Atividade física', options: [newTask('Correr'), newTask('Bicicleta')] });
    const teenDay = await todayOf(teen.id);
    const [run] = await optionsOf(teen);
    const { data, error } = await call<GroupDay>(clients.teo, 'choose_option', { group_day_id: teenDay.id, occurrence_id: run!.id });
    expect(error).toBeNull();
    expect(data.chosen_occurrence_id).toBe(run!.id);
  });
});

describe('set_order (order)', () => {
  it('keeps the child\'s order of the day, idempotent; the wrong set or the wrong kind is invalid_input', async () => {
    const group = await created({ child_id: lia.profileId, kind: 'order', title: 'Noite', options: [newTask('Lição'), newTask('Mochila'), newTask('Banho')] });
    const day = await todayOf(group.id);
    const [homework, bag, bath] = (await optionsOf(group)).map((row) => row.id);

    const order = [bath!, homework!, bag!];
    const { data, error } = await call<GroupDay>(clients.lia, 'set_order', { group_day_id: day.id, occurrence_ids: order });
    expect(error).toBeNull();
    expect(data.child_order).toEqual(order);
    const audits = await auditCount(day.id);
    const again = await call<GroupDay>(clients.lia, 'set_order', { group_day_id: day.id, occurrence_ids: order });
    expect(again.data.version).toBe(data.version);
    expect(await auditCount(day.id)).toBe(audits);

    expectRuleError((await call(clients.lia, 'set_order', { group_day_id: day.id, occurrence_ids: [bath, homework] })).error, 'invalid_input');
    expectRuleError((await call(clients.lia, 'set_order', { group_day_id: day.id, occurrence_ids: [bath, bath, homework] })).error, 'invalid_input');
    expectRuleError((await call(clients.lia, 'choose_option', { group_day_id: day.id, occurrence_id: bath })).error, 'invalid_input');
    expectRuleError((await call(clients.other, 'set_order', { group_day_id: day.id, occurrence_ids: order })).error, 'not_found');

    // Every task of an order group stays due: any of them starts.
    expect((await call(clients.lia, 'start_occurrence', { occurrence_id: homework })).error).toBeNull();
  });

  it('a teen orders their own group', async () => {
    const group = await created({ child_id: teo.profileId, kind: 'order', title: 'Domingo', options: [newTask('Roupa'), newTask('Agenda')] });
    const day = await todayOf(group.id);
    const ids = (await optionsOf(group)).map((row) => row.id).reverse();
    const { data, error } = await call<GroupDay>(clients.teo, 'set_order', { group_day_id: day.id, occurrence_ids: ids });
    expect(error).toBeNull();
    expect(data.child_order).toEqual(ids);
  });
});

describe('remove_choice_group', () => {
  it('cancels the group; its tasks leave it paused and today\'s untouched options leave the day', async () => {
    const group = await created({ child_id: lia.profileId, kind: 'one_of_three', title: 'Para remover', options: [newTask('Um'), newTask('Dois')] });
    const { data, error } = await call<Group>(clients.ana, 'remove_choice_group', { group_id: group.id, expected_version: group.version });
    expect(error).toBeNull();
    expect(data).toMatchObject({ status: 'canceled', options: [] });
    const { data: tasks } = await admin.from('tasks').select('status, choice_group_id').in('id', group.options.map((option) => option.task_id));
    expect(tasks).toEqual([
      { status: 'paused', choice_group_id: null },
      { status: 'paused', choice_group_id: null },
    ]);
    const { data: rows } = await admin.from('occurrences').select('status, canceled_reason').in('task_id', group.options.map((option) => option.task_id));
    expect(rows).toEqual([
      { status: 'canceled', canceled_reason: 'task_changed' },
      { status: 'canceled', canceled_reason: 'task_changed' },
    ]);
    // Nobody had chosen: today's group day goes away.
    const { data: days } = await admin.from('choice_group_days').select('id').eq('group_id', group.id);
    expect(days).toEqual([]);
    expectRuleError((await call(clients.ana, 'remove_choice_group', { group_id: group.id, expected_version: data.version })).error, 'invalid_transition');
  });
});

describe('day close of a group', () => {
  it('one of three without a choice: one not_done (missed_choice) on the first option, the others not_chosen', async () => {
    const group = await created({ child_id: lia.profileId, kind: 'one_of_three', title: 'Ontem sem escolha', options: [newTask('Primeira'), newTask('Segunda'), newTask('Terceira')] });
    const yesterday = addDays(today, -1);
    // Yesterday's group day and options, as the jobs would have left them.
    await insertRow('choice_group_days', { family_id: familyId, group_id: group.id, child_id: lia.profileId, day: yesterday });
    const ids: string[] = [];
    for (const option of group.options) {
      const row = await insertRow('occurrences', {
        family_id: familyId,
        task_id: option.task_id,
        child_id: lia.profileId,
        day: yesterday,
        scheduled_at: new Date(Date.now() - 24 * 3_600_000).toISOString(),
        crystals: 5,
        needs_confirmation: false,
      });
      ids.push(row.id);
    }

    const { error } = await admin.rpc('close_past_days', { family_id: familyId, as_of: new Date().toISOString() });
    expect(error).toBeNull();
    const { data: rows } = await admin.from('occurrences').select('id, status, canceled_reason, missed_choice').in('id', ids);
    const byId = (id: string) => rows!.find((row) => row.id === id);
    expect(byId(ids[0]!)).toMatchObject({ status: 'not_done', missed_choice: true });
    expect(byId(ids[1]!)).toMatchObject({ status: 'canceled', canceled_reason: 'not_chosen', missed_choice: false });
    expect(byId(ids[2]!)).toMatchObject({ status: 'canceled', canceled_reason: 'not_chosen' });
    const { data: closed } = await admin.from('choice_group_days').select('closed_at').eq('group_id', group.id).eq('day', yesterday).single();
    expect(closed!.closed_at).not.toBeNull();
    // The guardians hear it once, as a not_done of the group.
    const { data: alerts } = await admin.from('alerts').select('payload').eq('occurrence_id', ids[0]!);
    expect(alerts).toEqual([{ payload: expect.objectContaining({ missed_choice: true }) }]);

    // A closed day no longer takes a choice.
    const { data: dayRow } = await admin.from('choice_group_days').select('id').eq('group_id', group.id).eq('day', yesterday).single();
    expectRuleError((await call(clients.lia, 'choose_option', { group_day_id: dayRow!.id, occurrence_id: ids[1] })).error, 'invalid_transition');
  });
});

describe('skill history of a missed choice', () => {
  it('counts only in the primary skill of the option (the group\'s), not in its secondary skills', async () => {
    const skill = async (label: string) =>
      (await insertRow('skills', { family_id: familyId, name: `${label} ${runId}`, icon: 'star', description: 'x', modes: ['child', 'teen'] })).id;
    const primary = await skill('Primary');
    const secondary = await skill('Secondary');
    const skills = [
      { skill_id: primary, is_primary: true },
      { skill_id: secondary, is_primary: false },
    ];
    const group = await created({
      child_id: lia.profileId,
      kind: 'one_of_three',
      title: 'Habilidade',
      options: [{ task: { title: 'Com habilidades', icon: 'star', category: 'home', skills } }, newTask('Outra')],
    });
    const taskId = group.options[0]!.task_id;
    await admin.from('child_skills').update({ level: 'with_reminder' }).eq('child_id', lia.profileId).in('skill_id', [primary, secondary]);
    // Nine earlier missed choices of the same option, and yesterday's group day still open.
    // Each with its footprint, as record_footprints leaves it: the primary skill only, without a mark.
    for (let back = 2; back <= 10; back++) {
      const missed = await insertRow('occurrences', {
        family_id: familyId, task_id: taskId, child_id: lia.profileId, day: addDays(today, -back),
        scheduled_at: new Date(Date.now() - back * 24 * 3_600_000).toISOString(), crystals: 0, needs_confirmation: false,
        status: 'not_done', missed_choice: true,
      });
      await insertRow('footprints', {
        family_id: familyId, occurrence_id: missed.id, child_id: lia.profileId, skill_id: primary, mark: null, weight: 1,
      });
    }
    const yesterday = addDays(today, -1);
    await insertRow('choice_group_days', { family_id: familyId, group_id: group.id, child_id: lia.profileId, day: yesterday });
    for (const option of group.options) {
      await insertRow('occurrences', {
        family_id: familyId, task_id: option.task_id, child_id: lia.profileId, day: yesterday,
        scheduled_at: new Date(Date.now() - 24 * 3_600_000).toISOString(), crystals: 0, needs_confirmation: false,
      });
    }

    expect((await admin.rpc('close_past_days', { family_id: familyId, as_of: new Date().toISOString() })).error).toBeNull();
    const level = async (skillId: string) =>
      (await admin.from('child_skills').select('level').eq('child_id', lia.profileId).eq('skill_id', skillId).single()).data!.level;
    // Ten not_done with weight 1 in the primary skill: it moves down. None in the secondary one.
    expect(await level(primary)).toBe('with_help');
    expect(await level(secondary)).toBe('with_reminder');
    // Yesterday's missed choice left its footprint in the same transaction: the primary skill only.
    const closed = await admin
      .from('occurrences')
      .select('id')
      .eq('task_id', taskId)
      .eq('day', yesterday)
      .single();
    const footprints = await admin.from('footprints').select('skill_id, mark, weight').eq('occurrence_id', closed.data!.id);
    expect(footprints.data).toEqual([{ skill_id: primary, mark: null, weight: 1 }]);
  });
});

describe('RLS of choice_group_days', () => {
  it('the child reads their own days, the guardian the family\'s, another family nothing; nobody writes', async () => {
    const group = await created({ child_id: lia.profileId, kind: 'order', title: 'Leitura', options: [newTask('X'), newTask('Y')] });
    const day = await todayOf(group.id);
    const read = async (client: SupabaseClient) => (await client.from('choice_group_days').select('id').eq('id', day.id)).data ?? [];
    expect(await read(clients.lia)).toHaveLength(1);
    expect(await read(clients.ana)).toHaveLength(1);
    expect(await read(clients.teo)).toHaveLength(0);
    expect(await read(clients.other)).toHaveLength(0);
    const { error } = await clients.lia.from('choice_group_days').update({ child_order: [] }).eq('id', day.id);
    expect(error?.code).toBe('42501');
  });
});

