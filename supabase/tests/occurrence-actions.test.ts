// Integration tests for the occurrence action functions, the settling of a done occurrence and
// the audit log. They run against the local Supabase (npx supabase start).
import { DEFAULT_RULES_CONFIG, addDays } from '@hackathon/core';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PERMISSION_DENIED,
  admin,
  cleanup,
  createChild,
  createFamilyRow,
  createGuardian,
  insertRow,
  runId,
  signIn,
  type TestProfile,
} from './support';

/** SQLSTATE of every rule error; the message is the core error code. */
const RULE_ERROR = 'RL001';

// "Today" and "later today" must exist in the family's timezone while the tests run, so the
// family uses a timezone where it is between 01:00 and 18:59.
const CANDIDATE_TIMEZONES = [
  'America/Sao_Paulo',
  'Europe/Lisbon',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Pacific/Auckland',
  'America/Los_Angeles',
];

function localHour(timezone: string): number {
  const hour = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', hourCycle: 'h23' });
  return Number(hour.format(new Date()));
}

const timezone = CANDIDATE_TIMEZONES.find((candidate) => {
  const hour = localHour(candidate);
  return hour >= 1 && hour <= 18;
}) as string;

/** Local date "YYYY-MM-DD" in the family's timezone. */
const localDate = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(date);
const today = localDate(new Date());
const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

interface TestFamily {
  familyId: string;
  guardian: TestProfile;
  secondGuardian: TestProfile;
  child: TestProfile;
  teen: TestProfile;
}

interface Occurrence {
  id: string;
  status: string;
  mark: string | null;
  postpone_count: number;
  child_postpone_count: number;
  completed_step_positions: number[];
  awaiting_confirmation_since: string | null;
  done_at: string | null;
  scheduled_at: string;
}

let family: TestFamily;
let otherGuardian: SupabaseClient;
let guardian: SupabaseClient;
let secondGuardian: SupabaseClient;
let child: SupabaseClient;
let teen: SupabaseClient;

function expectRuleError(error: PostgrestError | null, code: string) {
  expect(error?.code).toBe(RULE_ERROR);
  expect(error?.message).toBe(code);
}

async function createSkill(label: string): Promise<string> {
  const skill = await insertRow('skills', {
    family_id: family.familyId,
    name: `${label} ${runId}`,
    icon: 'star',
    description: 'Test skill',
    modes: ['child', 'teen'],
  });
  return skill.id;
}

interface TaskOptions {
  childId?: string;
  needsConfirmation?: boolean;
  crystals?: number;
  dueDate?: string;
  skills?: { skillId: string; primary: boolean }[];
  steps?: number;
}

async function createTask(options: TaskOptions = {}): Promise<string> {
  const task = await insertRow('tasks', {
    family_id: family.familyId,
    child_id: options.childId ?? family.child.profileId,
    title: 'Test task',
    icon: 'star',
    category: 'home',
    needs_confirmation: options.needsConfirmation ?? false,
    crystals: options.crystals ?? 0,
    days_of_week: options.dueDate ? [] : [0, 1, 2, 3, 4, 5, 6],
    due_date: options.dueDate ?? null,
    time_of_day: '20:00',
    created_by: family.guardian.profileId,
  });
  for (const { skillId, primary } of options.skills ?? []) {
    await insertRow('task_skills', { task_id: task.id, skill_id: skillId, is_primary: primary });
  }
  for (let position = 0; position < (options.steps ?? 0); position++) {
    await insertRow('task_steps', { task_id: task.id, position, text: `Step ${position}` });
  }
  return task.id;
}

interface OccurrenceOptions {
  childId?: string;
  day?: string;
  needsConfirmation?: boolean;
  crystals?: number;
  /** Inserts a finished occurrence of the history, with its footprints for the given skills. */
  finished?: { status: 'done'; mark: string; footprints: { skillId: string; weight: number }[] } | { status: 'not_done' };
}

async function createOccurrence(taskId: string, options: OccurrenceOptions = {}): Promise<string> {
  const childId = options.childId ?? family.child.profileId;
  const finished = options.finished;
  const occurrence = await insertRow('occurrences', {
    family_id: family.familyId,
    task_id: taskId,
    child_id: childId,
    day: options.day ?? today,
    scheduled_at: minutesFromNow(30),
    crystals: options.crystals ?? 0,
    needs_confirmation: options.needsConfirmation ?? false,
    status: finished?.status ?? 'todo',
    ...(finished?.status === 'done' ? { mark: finished.mark, done_at: new Date().toISOString() } : {}),
  });
  if (finished?.status === 'done') {
    for (const { skillId, weight } of finished.footprints) {
      await insertRow('footprints', {
        family_id: family.familyId,
        occurrence_id: occurrence.id,
        child_id: childId,
        skill_id: skillId,
        mark: finished.mark,
        weight,
      });
    }
  }
  return occurrence.id;
}

async function call<T = Occurrence>(client: SupabaseClient, fn: string, args: Record<string, unknown>) {
  const { data, error } = await client.rpc(fn, args);
  return { data: data as T, error };
}

async function act<T = Occurrence>(client: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await call<T>(client, fn, args);
  expect(error).toBeNull();
  return data;
}

async function ledgerOf(occurrenceId: string) {
  const { data, error } = await admin
    .from('ledger_entries')
    .select('amount, kind, occurrence_cycle')
    .eq('occurrence_id', occurrenceId);
  if (error) throw error;
  return data;
}

async function levelOf(childId: string, skillId: string) {
  const { data, error } = await admin
    .from('child_skills')
    .select('level, level_changed_at')
    .eq('child_id', childId)
    .eq('skill_id', skillId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

beforeAll(async () => {
  const familyId = await createFamilyRow(`Actions family ${runId}`);
  const { error } = await admin.from('families').update({ timezone }).eq('id', familyId);
  if (error) throw error;
  family = {
    familyId,
    guardian: await createGuardian(familyId, 'actions'),
    secondGuardian: await createGuardian(familyId, 'actions-second'),
    child: await createChild(familyId, 'actions', 'child'),
    teen: await createChild(familyId, 'actions-teen', 'teen'),
  };
  const otherFamilyId = await createFamilyRow(`Actions other family ${runId}`);
  const other = await createGuardian(otherFamilyId, 'actions-other');

  [guardian, secondGuardian, child, teen, otherGuardian] = await Promise.all([
    signIn(family.guardian.email),
    signIn(family.secondGuardian.email),
    signIn(family.child.email),
    signIn(family.teen.email),
    signIn(other.email),
  ]);
});

afterAll(cleanup);

describe('rules_config', () => {
  it('returns the same numbers as DEFAULT_RULES_CONFIG in the core', async () => {
    const config = await act<unknown>(guardian, 'rules_config', {});
    expect(config).toEqual(DEFAULT_RULES_CONFIG);
  });
});

describe('happy path without confirmation', () => {
  it('start → mark_step → complete gives the mark, the credit and the footprints', async () => {
    const primary = await createSkill('Happy primary');
    const secondary = await createSkill('Happy secondary');
    const taskId = await createTask({
      crystals: 5,
      steps: 2,
      skills: [
        { skillId: primary, primary: true },
        { skillId: secondary, primary: false },
      ],
    });
    const occurrenceId = await createOccurrence(taskId, { crystals: 5 });

    expect((await act(child, 'start_occurrence', { occurrence_id: occurrenceId })).status).toBe('in_progress');
    const marked = await act(child, 'mark_step', { occurrence_id: occurrenceId, step_position: 0, done: true });
    expect(marked.completed_step_positions).toEqual([0]);
    const done = await act(child, 'complete_occurrence', { occurrence_id: occurrenceId });

    expect(done.status).toBe('done');
    expect(done.mark).toBe('independent');
    expect(done.done_at).not.toBeNull();
    expect(await ledgerOf(occurrenceId)).toEqual([{ amount: 5, kind: 'credit', occurrence_cycle: 0 }]);

    const footprints = await admin
      .from('footprints')
      .select('skill_id, mark, weight')
      .eq('occurrence_id', occurrenceId);
    expect(footprints.data).toEqual(
      expect.arrayContaining([
        { skill_id: primary, mark: 'independent', weight: 1 },
        { skill_id: secondary, mark: 'independent', weight: 0.5 },
      ]),
    );
    expect(footprints.data).toHaveLength(2);
    expect((await levelOf(family.child.profileId, primary))?.level).toBe('with_help');

    const audit = await guardian
      .from('audit_log')
      .select('action, actor_id, entity, before, after')
      .eq('entity_id', occurrenceId)
      .order('created_at');
    expect(audit.error).toBeNull();
    expect(audit.data?.map((entry) => [entry.action, entry.actor_id, entry.entity])).toEqual([
      ['start', family.child.profileId, 'occurrence'],
      ['mark_step', family.child.profileId, 'occurrence'],
      ['complete', family.child.profileId, 'occurrence'],
    ]);
    const completion = audit.data?.[2];
    expect(completion?.before.status).toBe('in_progress');
    expect(completion?.after.status).toBe('done');
  });

  it('a child does not read the audit log', async () => {
    const { data, error } = await child.from('audit_log').select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('no credit when the occurrence has no crystals', async () => {
    const occurrenceId = await createOccurrence(await createTask());
    await act(child, 'start_occurrence', { occurrence_id: occurrenceId });
    await act(child, 'complete_occurrence', { occurrence_id: occurrenceId });
    expect(await ledgerOf(occurrenceId)).toEqual([]);
  });
});

describe('with confirmation', () => {
  it('complete goes to awaiting_confirmation, without credit', async () => {
    const taskId = await createTask({ needsConfirmation: true, crystals: 4 });
    const occurrenceId = await createOccurrence(taskId, { needsConfirmation: true, crystals: 4 });
    await act(child, 'start_occurrence', { occurrence_id: occurrenceId });
    const waiting = await act(child, 'complete_occurrence', { occurrence_id: occurrenceId });

    expect(waiting.status).toBe('awaiting_confirmation');
    expect(waiting.awaiting_confirmation_since).not.toBeNull();
    expect(waiting.mark).toBeNull();
    expect(await ledgerOf(occurrenceId)).toEqual([]);
  });
});

describe('help requests', () => {
  it('keeps the status, gives the helped mark and attends only once', async () => {
    const occurrenceId = await createOccurrence(await createTask({ steps: 1 }));
    await act(child, 'start_occurrence', { occurrence_id: occurrenceId });

    const request = await act<{ id: string; step_position: number }>(child, 'request_help', {
      occurrence_id: occurrenceId,
      step_position: 0,
    });
    expect(request.step_position).toBe(0);
    const stored = await admin.from('occurrences').select('status').eq('id', occurrenceId).single();
    expect(stored.data?.status).toBe('in_progress');

    type Attended = { attended_by: string; attended_at: string };
    const first = await act<Attended>(guardian, 'attend_help_request', { help_request_id: request.id });
    expect(first.attended_by).toBe(family.guardian.profileId);
    const second = await act<Attended>(secondGuardian, 'attend_help_request', { help_request_id: request.id });
    expect(second.attended_by).toBe(family.guardian.profileId);
    expect(second.attended_at).toBe(first.attended_at);

    const done = await act(child, 'complete_occurrence', { occurrence_id: occurrenceId });
    expect(done.mark).toBe('helped');
  });

  it('a child cannot attend a help request', async () => {
    const occurrenceId = await createOccurrence(await createTask());
    await act(child, 'start_occurrence', { occurrence_id: occurrenceId });
    const request = await act<{ id: string }>(child, 'request_help', { occurrence_id: occurrenceId });
    const { error } = await call(child, 'attend_help_request', { help_request_id: request.id });
    expectRuleError(error, 'not_allowed_for_actor');
  });
});

describe('postpone', () => {
  it('child mode: the first postpone of the day passes, the second hits the limit', async () => {
    const occurrenceId = await createOccurrence(await createTask());
    const postponed = await act(child, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: minutesFromNow(60),
    });
    expect([postponed.postpone_count, postponed.child_postpone_count]).toEqual([1, 1]);

    const { error } = await call(child, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: minutesFromNow(90),
    });
    expectRuleError(error, 'postpone_limit_reached');
  });

  it('teen mode: two postpones pass, the third hits the limit', async () => {
    const occurrenceId = await createOccurrence(await createTask({ childId: family.teen.profileId }), {
      childId: family.teen.profileId,
    });
    await act(teen, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(60) });
    await act(teen, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(90) });
    const { error } = await call(teen, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: minutesFromNow(120),
    });
    expectRuleError(error, 'postpone_limit_reached');
  });

  it("a guardian's postpone does not count toward the limit", async () => {
    const occurrenceId = await createOccurrence(await createTask());
    await act(guardian, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(60) });
    const byGuardian = await act(guardian, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: minutesFromNow(70),
    });
    expect([byGuardian.postpone_count, byGuardian.child_postpone_count]).toEqual([2, 0]);

    const byChild = await act(child, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: minutesFromNow(80),
    });
    expect([byChild.postpone_count, byChild.child_postpone_count]).toEqual([3, 1]);
  });

  it("a guardian's postpone does not change the mark", async () => {
    const occurrenceId = await createOccurrence(await createTask());
    await act(guardian, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(60) });
    await act(child, 'start_occurrence', { occurrence_id: occurrenceId });
    const done = await act(child, 'complete_occurrence', { occurrence_id: occurrenceId });
    expect(done.mark).toBe('independent');
  });

  it("the child's postpone gives the reminded mark", async () => {
    const occurrenceId = await createOccurrence(await createTask());
    await act(child, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(60) });
    await act(child, 'start_occurrence', { occurrence_id: occurrenceId });
    const done = await act(child, 'complete_occurrence', { occurrence_id: occurrenceId });
    expect(done.mark).toBe('reminded');
  });

  it('rejects a time in the past or on another day, without using the limit', async () => {
    const occurrenceId = await createOccurrence(await createTask());
    const past = await call(child, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: minutesFromNow(-5),
    });
    expectRuleError(past.error, 'invalid_input');
    const tomorrow = await call(child, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: minutesFromNow(30 * 60),
    });
    expectRuleError(tomorrow.error, 'invalid_input');

    await act(child, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(60) });
  });

  it('one-off task: no daily limit before the due date, nothing after it', async () => {
    const dueDate = addDays(today, 3);
    const occurrenceId = await createOccurrence(await createTask({ dueDate }), { day: dueDate });
    for (const minutes of [60, 90, 120]) {
      await act(child, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(minutes) });
    }
    const afterDue = await call(child, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: minutesFromNow(5 * 24 * 60),
    });
    expectRuleError(afterDue.error, 'invalid_input');
  });
});

describe('skip_today', () => {
  it('is refused in child mode', async () => {
    const occurrenceId = await createOccurrence(await createTask());
    const { error } = await call(child, 'skip_today', { occurrence_id: occurrenceId });
    expectRuleError(error, 'not_allowed_for_actor');
  });

  it('a teen skips, and the reason goes to the audit log', async () => {
    const occurrenceId = await createOccurrence(await createTask({ childId: family.teen.profileId }), {
      childId: family.teen.profileId,
    });
    const skipped = await act(teen, 'skip_today', { occurrence_id: occurrenceId, reason: 'Prova amanhã' });
    expect(skipped.status).toBe('not_done');

    const audit = await guardian
      .from('audit_log')
      .select('action, actor_id, after')
      .eq('entity_id', occurrenceId)
      .single();
    expect(audit.data?.action).toBe('skip_today');
    expect(audit.data?.actor_id).toBe(family.teen.profileId);
    expect(audit.data?.after.reason).toBe('Prova amanhã');
  });
});

describe('skill level', () => {
  it('4 of 5 reminded, with half footprints, moves from with_help to with_reminder', async () => {
    const skill = await createSkill('Backpack');
    const primaryTask = await createTask({ skills: [{ skillId: skill, primary: true }] });
    const secondaryTask = await createTask({ skills: [{ skillId: skill, primary: false }] });
    const done = (mark: string, weight: number) => ({
      status: 'done' as const,
      mark,
      footprints: [{ skillId: skill, weight }],
    });
    // History: 2 full (1 reminded, 1 helped) + 4 half reminded = 4. Today's adds 1 reminded.
    await createOccurrence(primaryTask, { day: addDays(today, -1), finished: done('reminded', 1) });
    await createOccurrence(primaryTask, { day: addDays(today, -2), finished: done('helped', 1) });
    for (const daysAgo of [1, 2, 3, 4]) {
      await createOccurrence(secondaryTask, { day: addDays(today, -daysAgo), finished: done('reminded', 0.5) });
    }

    const occurrenceId = await createOccurrence(primaryTask);
    await act(child, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(60) });
    await act(child, 'start_occurrence', { occurrence_id: occurrenceId });
    expect((await act(child, 'complete_occurrence', { occurrence_id: occurrenceId })).mark).toBe('reminded');

    const level = await levelOf(family.child.profileId, skill);
    expect(level?.level).toBe('with_reminder');
    expect(level?.level_changed_at).not.toBeNull();
  });

  it('3 not_done in 5 moves down one level, skip_today included', async () => {
    const skill = await createSkill('Homework');
    const teenId = family.teen.profileId;
    await insertRow('child_skills', { child_id: teenId, skill_id: skill, level: 'with_reminder' });
    const taskId = await createTask({ childId: teenId, skills: [{ skillId: skill, primary: true }] });
    const independent = { status: 'done' as const, mark: 'independent', footprints: [{ skillId: skill, weight: 1 }] };
    await createOccurrence(taskId, { childId: teenId, day: addDays(today, -1), finished: independent });
    await createOccurrence(taskId, { childId: teenId, day: addDays(today, -2), finished: { status: 'not_done' } });
    await createOccurrence(taskId, { childId: teenId, day: addDays(today, -3), finished: independent });
    await createOccurrence(taskId, { childId: teenId, day: addDays(today, -4), finished: { status: 'not_done' } });

    const occurrenceId = await createOccurrence(taskId, { childId: teenId });
    await act(teen, 'skip_today', { occurrence_id: occurrenceId });

    expect((await levelOf(teenId, skill))?.level).toBe('with_help');
  });
});

describe('errors', () => {
  it('invalid_transition for an action the status does not allow', async () => {
    const occurrenceId = await createOccurrence(await createTask());
    const { error } = await call(child, 'complete_occurrence', { occurrence_id: occurrenceId });
    expectRuleError(error, 'invalid_transition');
  });

  it('not_found for another family, a sibling and an unknown id', async () => {
    const occurrenceId = await createOccurrence(await createTask());
    expectRuleError((await call(otherGuardian, 'start_occurrence', { occurrence_id: occurrenceId })).error, 'not_found');
    expectRuleError((await call(teen, 'start_occurrence', { occurrence_id: occurrenceId })).error, 'not_found');
    expectRuleError(
      (await call(child, 'start_occurrence', { occurrence_id: '00000000-0000-4000-8000-000000000000' })).error,
      'not_found',
    );
  });

  it('not_allowed_for_actor when a guardian calls start', async () => {
    const occurrenceId = await createOccurrence(await createTask());
    const { error } = await call(guardian, 'start_occurrence', { occurrence_id: occurrenceId });
    expectRuleError(error, 'not_allowed_for_actor');
  });

  it('invalid_input for a step that does not exist', async () => {
    const occurrenceId = await createOccurrence(await createTask({ steps: 1 }));
    await act(child, 'start_occurrence', { occurrence_id: occurrenceId });
    const { error } = await call(child, 'mark_step', { occurrence_id: occurrenceId, step_position: 5, done: true });
    expectRuleError(error, 'invalid_input');
  });

  it('a failed call leaves no audit entry', async () => {
    const occurrenceId = await createOccurrence(await createTask());
    await call(guardian, 'start_occurrence', { occurrence_id: occurrenceId });
    const { data } = await admin.from('audit_log').select('id').eq('entity_id', occurrenceId);
    expect(data).toEqual([]);
  });
});

describe('concurrency', () => {
  it('two complete calls at the same time: one passes, one gets invalid_transition, one credit', async () => {
    const occurrenceId = await createOccurrence(await createTask({ crystals: 3 }), { crystals: 3 });
    await act(child, 'start_occurrence', { occurrence_id: occurrenceId });
    const otherSession = await signIn(family.child.email);

    const results = await Promise.all([
      call(child, 'complete_occurrence', { occurrence_id: occurrenceId }),
      call(otherSession, 'complete_occurrence', { occurrence_id: occurrenceId }),
    ]);
    const failures = results.filter((result) => result.error);
    expect(results.filter((result) => !result.error)).toHaveLength(1);
    expect(failures).toHaveLength(1);
    expectRuleError(failures[0]?.error ?? null, 'invalid_transition');
    expect(await ledgerOf(occurrenceId)).toEqual([{ amount: 3, kind: 'credit', occurrence_cycle: 0 }]);
  });
});

describe('audit log has no direct writes', () => {
  it('guardian and child cannot insert', async () => {
    for (const client of [guardian, child]) {
      const { error } = await client.from('audit_log').insert({
        family_id: family.familyId,
        action: 'start',
        entity: 'occurrence',
        entity_id: family.child.profileId,
      });
      expect(error?.code).toBe(PERMISSION_DENIED);
    }
  });

  it('nobody updates or deletes, not even the service role', async () => {
    const { data } = await admin.from('audit_log').select('id').eq('family_id', family.familyId).limit(1).single();
    const entryId = data?.id as string;
    for (const client of [guardian, admin]) {
      const updated = await client.from('audit_log').update({ action: 'changed' }).eq('id', entryId);
      expect(updated.error?.code).toBe(PERMISSION_DENIED);
      const deleted = await client.from('audit_log').delete().eq('id', entryId);
      expect(deleted.error?.code).toBe(PERMISSION_DENIED);
    }
  });

  it('internal functions are not callable', async () => {
    for (const fn of ['settle_occurrence', 'recalculate_skill_levels']) {
      const { error } = await guardian.rpc(fn, { occurrence_id: family.child.profileId });
      expect(error?.code).toBe(PERMISSION_DENIED);
    }
  });
});
