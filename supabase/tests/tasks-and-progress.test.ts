// Integration tests for tasks, occurrences and progress: RLS, privileges and schema rules.
// They run against the local Supabase (npx supabase start).
import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CHECK_VIOLATION,
  PERMISSION_DENIED,
  UNIQUE_VIOLATION,
  admin,
  anonClient,
  cleanup,
  createChild,
  createFamilyRow,
  createGuardian,
  insertRow,
  runId,
  signIn,
  type TestProfile,
} from './support';

const TABLES = [
  'skills',
  'child_skills',
  'choice_groups',
  'tasks',
  'task_steps',
  'task_skills',
  'occurrences',
  'help_requests',
  'footprints',
  'badges',
  'ledger_entries',
  'child_balances',
] as const;

type Table = (typeof TABLES)[number];

/** Columns that identify a row, joined with ":" for tables with a composite key. */
const KEY_COLUMNS: Record<Table, string[]> = {
  skills: ['id'],
  child_skills: ['child_id', 'skill_id'],
  choice_groups: ['id'],
  tasks: ['id'],
  task_steps: ['id'],
  task_skills: ['task_id', 'skill_id'],
  occurrences: ['id'],
  help_requests: ['id'],
  footprints: ['id'],
  badges: ['id'],
  ledger_entries: ['id'],
  child_balances: ['child_id'],
};

/** Tables whose rows belong to one child. Skills are checked on their own. */
const CHILD_TABLES = TABLES.filter((table) => table !== 'skills');

type Keys = Record<Table, string[]>;

const emptyKeys = (): Keys =>
  Object.fromEntries(TABLES.map((table) => [table, [] as string[]])) as unknown as Keys;

interface TestFamily {
  familyId: string;
  guardian: TestProfile;
  child: TestProfile;
  sibling: TestProfile;
  familySkillId: string;
  childTaskId: string;
  childOccurrenceId: string;
  /** Rows of the child, of the sibling and of the family (the family's own skill). */
  childKeys: Keys;
  siblingKeys: Keys;
}

let defaultSkillIds: string[];

async function seedChildRows(
  familyId: string,
  child: TestProfile,
  guardian: TestProfile,
  familySkillId: string,
  label: string,
): Promise<{ keys: Keys; taskId: string; occurrenceId: string }> {
  const keys = emptyKeys();
  const childId = child.profileId;
  const [defaultSkillId] = defaultSkillIds as [string];

  await insertRow('child_skills', { child_id: childId, skill_id: defaultSkillId });
  keys.child_skills.push(`${childId}:${defaultSkillId}`);

  const group = await insertRow('choice_groups', {
    family_id: familyId,
    child_id: childId,
    kind: 'one_of_three',
    title: `Group ${label}`,
  });
  keys.choice_groups.push(group.id);

  const task = await insertRow('tasks', {
    family_id: familyId,
    child_id: childId,
    title: `Task ${label}`,
    icon: 'backpack',
    category: 'school',
    crystals: 5,
    days_of_week: [1, 3, 5],
    time_of_day: '20:00',
    choice_group_id: group.id,
    created_by: guardian.profileId,
  });
  keys.tasks.push(task.id);

  const step = await insertRow('task_steps', { task_id: task.id, position: 0, text: 'Open the bag' });
  keys.task_steps.push(step.id);

  await insertRow('task_skills', { task_id: task.id, skill_id: defaultSkillId, is_primary: true });
  await insertRow('task_skills', { task_id: task.id, skill_id: familySkillId, is_primary: false });
  keys.task_skills.push(`${task.id}:${defaultSkillId}`, `${task.id}:${familySkillId}`);

  const occurrence = await insertRow('occurrences', {
    family_id: familyId,
    task_id: task.id,
    child_id: childId,
    day: '2026-12-21',
    scheduled_at: '2026-12-21T23:00:00Z',
    crystals: 5,
    needs_confirmation: false,
    status: 'done',
    mark: 'independent',
    done_at: '2026-12-21T23:10:00Z',
  });
  keys.occurrences.push(occurrence.id);

  const help = await insertRow('help_requests', { occurrence_id: occurrence.id, step_position: 0 });
  keys.help_requests.push(help.id);

  const footprint = await insertRow('footprints', {
    family_id: familyId,
    occurrence_id: occurrence.id,
    child_id: childId,
    skill_id: defaultSkillId,
    mark: 'independent',
    weight: 1,
  });
  keys.footprints.push(footprint.id);

  const badge = await insertRow('badges', { child_id: childId, type: 'first_task' });
  keys.badges.push(badge.id);

  const credit = await insertRow('ledger_entries', {
    family_id: familyId,
    child_id: childId,
    amount: 5,
    kind: 'credit',
    occurrence_id: occurrence.id,
    occurrence_cycle: 0,
    idempotency_key: `credit-${occurrence.id}`,
  });
  keys.ledger_entries.push(credit.id);
  keys.child_balances.push(childId);

  return { keys, taskId: task.id, occurrenceId: occurrence.id };
}

async function createFamily(label: string): Promise<TestFamily> {
  const familyId = await createFamilyRow(`Tasks family ${label}`);
  const guardian = await createGuardian(familyId, `tasks-${label}`);
  const child = await createChild(familyId, `tasks-${label}`, 'child');
  const sibling = await createChild(familyId, `tasks-${label}-sibling`, 'teen');
  const familySkill = await insertRow('skills', {
    family_id: familyId,
    name: `Skill ${label} ${runId}`,
    icon: 'star',
    description: 'Family skill',
    modes: ['child', 'teen'],
  });

  const own = await seedChildRows(familyId, child, guardian, familySkill.id, `${label}-child`);
  const theirs = await seedChildRows(familyId, sibling, guardian, familySkill.id, `${label}-sibling`);

  return {
    familyId,
    guardian,
    child,
    sibling,
    familySkillId: familySkill.id,
    childTaskId: own.taskId,
    childOccurrenceId: own.occurrenceId,
    childKeys: own.keys,
    siblingKeys: theirs.keys,
  };
}

async function visibleKeys(client: SupabaseClient, table: Table): Promise<string[]> {
  const columns = KEY_COLUMNS[table];
  const { data, error } = await client.from(table).select(columns.join(', '));
  expect(error).toBeNull();
  const rows = (data ?? []) as unknown as Record<string, string>[];
  return rows.map((row) => columns.map((column) => row[column]).join(':')).sort();
}

const sorted = (values: string[]) => [...values].sort();

let familyA: TestFamily;
let familyB: TestFamily;
let guardianA: SupabaseClient;
let childA: SupabaseClient;

beforeAll(async () => {
  const { data, error } = await admin.from('skills').select('id').is('family_id', null).order('name');
  if (error) throw error;
  defaultSkillIds = data.map((skill) => skill.id);

  familyA = await createFamily('a');
  familyB = await createFamily('b');
  guardianA = await signIn(familyA.guardian.email);
  childA = await signIn(familyA.child.email);
});

afterAll(cleanup);

describe('default skills', () => {
  it('has the six default skills, Dinheiro only for teens', async () => {
    const { data, error } = await admin
      .from('skills')
      .select('name, modes')
      .is('family_id', null)
      .order('name');
    expect(error).toBeNull();
    expect(data).toEqual([
      { name: 'Casa e família', modes: ['child', 'teen'] },
      { name: 'Cuidado comigo', modes: ['child', 'teen'] },
      { name: 'Dinheiro', modes: ['teen'] },
      { name: 'Escola e estudos', modes: ['child', 'teen'] },
      { name: 'Organização', modes: ['child', 'teen'] },
      { name: 'Tempo e rotina', modes: ['child', 'teen'] },
    ]);
  });

  it('guardian and child read the default skills and their family skill, not the other family one', async () => {
    const expected = sorted([...defaultSkillIds, familyA.familySkillId]);
    expect(await visibleKeys(guardianA, 'skills')).toEqual(expected);
    expect(await visibleKeys(childA, 'skills')).toEqual(expected);
  });

  it('anonymous users read nothing', async () => {
    const { error } = await anonClient().from('skills').select('id');
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});

describe('guardian reads the whole family and nothing of another family', () => {
  it.each(CHILD_TABLES)('%s', async (table) => {
    const visible = await visibleKeys(guardianA, table);
    expect(visible).toEqual(sorted([...familyA.childKeys[table], ...familyA.siblingKeys[table]]));
    const otherFamily = [...familyB.childKeys[table], ...familyB.siblingKeys[table]];
    expect(visible.filter((key) => otherFamily.includes(key))).toEqual([]);
  });
});

describe('child reads only their own rows', () => {
  it.each(CHILD_TABLES)('%s', async (table) => {
    const visible = await visibleKeys(childA, table);
    expect(visible).toEqual(sorted(familyA.childKeys[table]));
  });

  it('does not see the sibling tasks or ledger', async () => {
    const tasks = await childA.from('tasks').select('id').eq('child_id', familyA.sibling.profileId);
    expect(tasks.data).toEqual([]);
    const ledger = await childA.from('ledger_entries').select('id').eq('child_id', familyA.sibling.profileId);
    expect(ledger.data).toEqual([]);
  });

  it('sees their own balance', async () => {
    const { data, error } = await childA.from('child_balances').select('child_id, balance');
    expect(error).toBeNull();
    expect(data).toEqual([{ child_id: familyA.child.profileId, balance: 5 }]);
  });

  it('cannot read the idempotency key of the ledger', async () => {
    const { error } = await childA.from('ledger_entries').select('idempotency_key');
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});

describe('no direct writes', () => {
  const writers = () => [
    ['guardian', guardianA],
    ['child', childA],
  ] as const;

  it.each(TABLES.filter((table) => table !== 'child_balances'))('insert into %s is denied', async (table) => {
    for (const [, client] of writers()) {
      // Any existing column will do: the missing grant fails before any constraint.
      const [column] = KEY_COLUMNS[table] as [string];
      const row: Record<string, string> = { [column]: randomUUID() };
      const { error } = await client.from(table).insert(row);
      expect(error?.code).toBe(PERMISSION_DENIED);
    }
  });

  it('update and delete of tasks and occurrences are denied', async () => {
    for (const [, client] of writers()) {
      const task = await client.from('tasks').update({ title: 'Changed' }).eq('id', familyA.childTaskId);
      expect(task.error?.code).toBe(PERMISSION_DENIED);
      const occurrence = await client
        .from('occurrences')
        .update({ status: 'todo' })
        .eq('id', familyA.childOccurrenceId);
      expect(occurrence.error?.code).toBe(PERMISSION_DENIED);
      const deleted = await client.from('tasks').delete().eq('id', familyA.childTaskId);
      expect(deleted.error?.code).toBe(PERMISSION_DENIED);
    }
    const stored = await admin.from('tasks').select('title').eq('id', familyA.childTaskId).single();
    expect(stored.data?.title).toBe('Task a-child');
  });

  it('nobody updates or deletes ledger entries, not even the service role', async () => {
    const [entryId] = familyA.childKeys.ledger_entries as [string];
    for (const client of [guardianA, childA, admin]) {
      const updated = await client.from('ledger_entries').update({ amount: 500 }).eq('id', entryId);
      expect(updated.error?.code).toBe(PERMISSION_DENIED);
      const deleted = await client.from('ledger_entries').delete().eq('id', entryId);
      expect(deleted.error?.code).toBe(PERMISSION_DENIED);
    }
    const stored = await admin.from('ledger_entries').select('amount').eq('id', entryId).single();
    expect(stored.data?.amount).toBe(5);
  });
});

describe('schema rules', () => {
  const baseTask = () => ({
    family_id: familyA.familyId,
    child_id: familyA.child.profileId,
    title: 'Rule check',
    icon: 'star',
    category: 'home',
    time_of_day: '08:00',
    created_by: familyA.guardian.profileId,
  });

  it('a task is either one-off or recurring', async () => {
    const both = await admin.from('tasks').insert({ ...baseTask(), days_of_week: [1], due_date: '2026-12-24' });
    expect(both.error?.code).toBe(CHECK_VIOLATION);
    const neither = await admin.from('tasks').insert({ ...baseTask(), days_of_week: [] });
    expect(neither.error?.code).toBe(CHECK_VIOLATION);
    const oneOff = await admin.from('tasks').insert({ ...baseTask(), due_date: '2026-12-24' });
    expect(oneOff.error).toBeNull();
  });

  it('days of the week are 0 to 6 without repeats', async () => {
    const repeated = await admin.from('tasks').insert({ ...baseTask(), days_of_week: [1, 1] });
    expect(repeated.error?.code).toBe(CHECK_VIOLATION);
    const outOfRange = await admin.from('tasks').insert({ ...baseTask(), days_of_week: [7] });
    expect(outOfRange.error?.code).toBe(CHECK_VIOLATION);
  });

  it('rejects a child_id from another family', async () => {
    const { error } = await admin
      .from('tasks')
      .insert({ ...baseTask(), child_id: familyB.child.profileId, days_of_week: [1] });
    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it('rejects a guardian as child_id', async () => {
    const { error } = await admin
      .from('tasks')
      .insert({ ...baseTask(), child_id: familyA.guardian.profileId, days_of_week: [1] });
    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it('rejects an occurrence whose family does not match the task', async () => {
    const { error } = await admin.from('occurrences').insert({
      family_id: familyB.familyId,
      task_id: familyA.childTaskId,
      child_id: familyA.child.profileId,
      day: '2026-12-22',
      scheduled_at: '2026-12-22T23:00:00Z',
      crystals: 1,
      needs_confirmation: false,
    });
    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it('footprint weight is 1 or 0.5', async () => {
    const footprint = {
      family_id: familyA.familyId,
      occurrence_id: familyA.childOccurrenceId,
      child_id: familyA.child.profileId,
      skill_id: familyA.familySkillId,
      mark: 'reminded',
    };
    const wrong = await admin.from('footprints').insert({ ...footprint, weight: 0.7 });
    expect(wrong.error?.code).toBe(CHECK_VIOLATION);
    const half = await admin.from('footprints').insert({ ...footprint, weight: 0.5 });
    expect(half.error).toBeNull();
  });

  it('a task has at most 3 skills and one primary', async () => {
    const task = await insertRow('tasks', { ...baseTask(), days_of_week: [2] });
    const [first, second, third, fourth] = defaultSkillIds as [string, string, string, string];

    await insertRow('task_skills', { task_id: task.id, skill_id: first, is_primary: true });
    const secondPrimary = await admin
      .from('task_skills')
      .insert({ task_id: task.id, skill_id: second, is_primary: true });
    expect(secondPrimary.error?.code).toBe(UNIQUE_VIOLATION);

    await insertRow('task_skills', { task_id: task.id, skill_id: second });
    await insertRow('task_skills', { task_id: task.id, skill_id: third });
    const extra = await admin.from('task_skills').insert({ task_id: task.id, skill_id: fourth });
    expect(extra.error?.code).toBe(CHECK_VIOLATION);
  });

  it('rejects a skill of another family', async () => {
    const { error } = await admin
      .from('task_skills')
      .insert({ task_id: familyA.childTaskId, skill_id: familyB.familySkillId });
    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  describe('credits per occurrence cycle', () => {
    // The seed already gave a credit in cycle 0 to the child's occurrence.
    const credit = (cycle: number | null, key: string) => ({
      family_id: familyA.familyId,
      child_id: familyA.child.profileId,
      amount: 5,
      kind: 'credit',
      occurrence_id: familyA.childOccurrenceId,
      occurrence_cycle: cycle,
      idempotency_key: `${key}-${familyA.childOccurrenceId}`,
    });

    it('accepts a new credit in a new cycle, after a correction', async () => {
      const { error } = await admin.from('ledger_entries').insert(credit(1, 'cycle-1'));
      expect(error).toBeNull();
    });

    it('rejects a second credit in the same cycle', async () => {
      const { error } = await admin.from('ledger_entries').insert(credit(0, 'cycle-0-again'));
      expect(error?.code).toBe(UNIQUE_VIOLATION);
    });

    it('rejects a credit without a cycle', async () => {
      const { error } = await admin.from('ledger_entries').insert(credit(null, 'no-cycle'));
      expect(error?.code).toBe(CHECK_VIOLATION);
    });

    it('rejects a cycle on an entry that is not a credit', async () => {
      const { error } = await admin.from('ledger_entries').insert({
        ...credit(2, 'adjustment-with-cycle'),
        kind: 'family_adjustment',
        occurrence_id: null,
      });
      expect(error?.code).toBe(CHECK_VIOLATION);
    });
  });

  describe('one active footprint per occurrence and skill', () => {
    const footprint = () => ({
      family_id: familyA.familyId,
      occurrence_id: familyA.childOccurrenceId,
      child_id: familyA.child.profileId,
      // The seed footprint uses the first default skill; this one uses the second.
      skill_id: defaultSkillIds[1],
      mark: 'reminded',
      weight: 0.5,
    });

    it('rejects a second active footprint, and accepts it once the first is removed', async () => {
      const first = await insertRow('footprints', footprint());

      const duplicate = await admin.from('footprints').insert(footprint());
      expect(duplicate.error?.code).toBe(UNIQUE_VIOLATION);

      const removed = await admin
        .from('footprints')
        .update({ removed_at: new Date().toISOString() })
        .eq('id', first.id);
      expect(removed.error).toBeNull();

      const redone = await admin.from('footprints').insert({ ...footprint(), mark: 'independent' });
      expect(redone.error).toBeNull();
    });
  });

  it('confirmation_released_by stays empty while the task needs confirmation', async () => {
    const released = { ...baseTask(), days_of_week: [4], confirmation_released_by: 'guardians' };
    const needsConfirmation = await admin
      .from('tasks')
      .insert({ ...released, needs_confirmation: true });
    expect(needsConfirmation.error?.code).toBe(CHECK_VIOLATION);

    const withoutConfirmation = await admin
      .from('tasks')
      .insert({ ...released, needs_confirmation: false });
    expect(withoutConfirmation.error).toBeNull();

    const neverHadConfirmation = await admin
      .from('tasks')
      .insert({ ...baseTask(), days_of_week: [4], needs_confirmation: false });
    expect(neverHadConfirmation.error).toBeNull();
  });

  it('rejects a ledger entry for a child of another family', async () => {
    const { error } = await admin.from('ledger_entries').insert({
      family_id: familyA.familyId,
      child_id: familyB.child.profileId,
      amount: 3,
      kind: 'family_adjustment',
      idempotency_key: `cross-family-${runId}`,
    });
    expect(error?.code).toBe(CHECK_VIOLATION);
  });
});
