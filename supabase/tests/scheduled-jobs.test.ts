// Integration tests for the system jobs (close past days, return paused, generate today,
// automatic approval), their per-family runner, the demo button and the pg_cron schedule.
// Every job is called with a fixed as_of.
import { addDays, dayOfWeek } from '@hackathon/core';
import { afterAll, describe, expect, it } from 'vitest';
import {
  act,
  call,
  createTimezoneFamily,
  expectRuleError,
  levelOf,
  occurrenceFixtures,
  today,
  type Occurrence,
} from './occurrence-fixtures';
import {
  PERMISSION_DENIED,
  admin,
  cleanup,
  createChild,
  createGuardian,
  insertRow,
  runId,
  signIn,
  type TestProfile,
} from './support';

/** The fixed "now" of the jobs, and the same moment tomorrow (the day turning). */
const asOf = new Date().toISOString();
const asOfTomorrow = new Date(Date.parse(asOf) + 24 * 3_600_000).toISOString();
const minutesBefore = (iso: string, minutes: number) => new Date(Date.parse(iso) - minutes * 60_000).toISOString();

interface JobsFamily extends ReturnType<typeof occurrenceFixtures> {
  familyId: string;
  guardian: TestProfile;
  child: TestProfile;
}

async function setupFamily(label: string): Promise<JobsFamily> {
  const familyId = await createTimezoneFamily(`Jobs ${label} ${runId}`);
  const guardian = await createGuardian(familyId, `jobs-${label}`);
  const child = await createChild(familyId, `jobs-${label}`);
  const fixtures = occurrenceFixtures(() => ({
    familyId,
    guardianProfileId: guardian.profileId,
    defaultChildId: child.profileId,
  }));
  return { familyId, guardian, child, ...fixtures };
}

async function occurrence(id: string): Promise<Occurrence & { canceled_reason: string | null; paused_at: string | null }> {
  const { data, error } = await admin.from('occurrences').select('*').eq('id', id).single();
  if (error) throw error;
  return data;
}

async function occurrencesOf(taskId: string): Promise<Occurrence[]> {
  const { data, error } = await admin.from('occurrences').select('*').eq('task_id', taskId).order('day');
  if (error) throw error;
  return data;
}

async function alertsOf(occurrenceId: string) {
  const { data, error } = await admin
    .from('alerts')
    .select('kind, delivery')
    .eq('occurrence_id', occurrenceId)
    .order('created_at');
  if (error) throw error;
  return data;
}

const job = <T = number>(name: string, args: Record<string, unknown>) => act<T>(admin, name, args);

afterAll(cleanup);

describe('close_past_days', () => {
  it('yesterday’s todo and paused become not_done, today stays, and the level goes down', async () => {
    const family = await setupFamily('close');
    const childId = family.child.profileId;
    const skill = await family.createSkill('Close skill');
    const task = await family.createTask({ skills: [{ skillId: skill, primary: true }] });
    const otherTask = await family.createTask();
    await insertRow('child_skills', { child_id: childId, skill_id: skill, level: 'with_reminder' });

    // History: 3 independent and 2 not_done. Closing yesterday makes it 3 not_done in 5.
    for (const day of [-6, -5, -4]) {
      await family.createOccurrence(task, {
        day: addDays(today, day),
        finished: { status: 'done', mark: 'independent', footprints: [{ skillId: skill, weight: 1 }] },
      });
    }
    for (const day of [-3, -2]) {
      await family.createOccurrence(task, { day: addDays(today, day), finished: { status: 'not_done' } });
    }
    const yesterdayTodo = await family.createOccurrence(task, { day: addDays(today, -1) });
    const yesterdayPaused = await family.createOccurrence(otherTask, {
      day: addDays(today, -1),
      extra: { status: 'paused' },
    });
    const todayTodo = await family.createOccurrence(task);

    expect(await job('close_past_days', { family_id: family.familyId, as_of: asOf })).toBe(2);
    expect((await occurrence(yesterdayTodo)).status).toBe('not_done');
    expect(await occurrence(yesterdayPaused)).toMatchObject({ status: 'not_done', paused_at: null });
    expect((await occurrence(todayTodo)).status).toBe('todo');
    expect((await levelOf(childId, skill))?.level).toBe('with_help');

    expect(await alertsOf(yesterdayTodo)).toEqual(
      expect.arrayContaining([
        { kind: 'not_done', delivery: 'digest' },
        { kind: 'level_down', delivery: 'now' },
      ]),
    );
    const audit = await admin.from('audit_log').select('actor_id, action').eq('entity_id', yesterdayTodo).single();
    expect(audit.data).toEqual({ actor_id: null, action: 'expire' });

    // Idempotent.
    expect(await job('close_past_days', { family_id: family.familyId, as_of: asOf })).toBe(0);
  });

  it('yesterday’s in_progress becomes not_done with its alert and level; its help request stays', async () => {
    const family = await setupFamily('in-progress');
    const childId = family.child.profileId;
    const skill = await family.createSkill('In progress skill');
    const task = await family.createTask({ skills: [{ skillId: skill, primary: true }] });
    await insertRow('child_skills', { child_id: childId, skill_id: skill, level: 'with_reminder' });

    // History: 3 independent and 2 not_done. Closing yesterday makes it 3 not_done in 5.
    for (const day of [-6, -5, -4]) {
      await family.createOccurrence(task, {
        day: addDays(today, day),
        finished: { status: 'done', mark: 'independent', footprints: [{ skillId: skill, weight: 1 }] },
      });
    }
    for (const day of [-3, -2]) {
      await family.createOccurrence(task, { day: addDays(today, day), finished: { status: 'not_done' } });
    }
    const yesterday = await family.createOccurrence(task, {
      day: addDays(today, -1),
      extra: { status: 'in_progress' },
    });
    const help = await insertRow('help_requests', { occurrence_id: yesterday, step_position: 0 });
    const awaiting = await family.createOccurrence(await family.createTask({ needsConfirmation: true }), {
      day: addDays(today, -1),
      needsConfirmation: true,
      extra: { status: 'awaiting_confirmation', awaiting_confirmation_since: minutesBefore(asOf, 60) },
    });

    expect(await job('close_past_days', { family_id: family.familyId, as_of: asOf })).toBe(1);
    expect((await occurrence(yesterday)).status).toBe('not_done');
    expect((await occurrence(awaiting)).status).toBe('awaiting_confirmation');
    expect((await levelOf(childId, skill))?.level).toBe('with_help');
    expect(await alertsOf(yesterday)).toEqual(
      expect.arrayContaining([
        { kind: 'not_done', delivery: 'digest' },
        { kind: 'level_down', delivery: 'now' },
      ]),
    );
    const audit = await admin.from('audit_log').select('actor_id, action').eq('entity_id', yesterday).single();
    expect(audit.data).toEqual({ actor_id: null, action: 'expire' });
    const helpAfter = await admin.from('help_requests').select('attended_at').eq('id', help.id).single();
    expect(helpAfter.data).toEqual({ attended_at: null });
  });

  it('in_review started yesterday stays today; started the day before yesterday becomes not_done', async () => {
    const family = await setupFamily('review');
    const task = await family.createTask();
    const inReview = (day: number) =>
      family.createOccurrence(task, {
        day: addDays(today, day),
        extra: { status: 'in_review', review_started_on: addDays(today, day) },
      });
    const startedYesterday = await inReview(-1);
    const startedBefore = await inReview(-2);

    await job('close_past_days', { family_id: family.familyId, as_of: asOf });
    expect((await occurrence(startedYesterday)).status).toBe('in_review');
    expect((await occurrence(startedBefore)).status).toBe('not_done');
  });
});

describe('return_paused', () => {
  it('pause sets paused_at and resume clears it', async () => {
    const family = await setupFamily('pause');
    const child = await signIn(family.child.email);
    const id = await family.createOccurrence(await family.createTask());
    await act(child, 'start_occurrence', { occurrence_id: id });
    expect((await act(child, 'pause_occurrence', { occurrence_id: id })).status).toBe('paused');
    expect((await occurrence(id)).paused_at).not.toBeNull();
    await act(child, 'resume_occurrence', { occurrence_id: id });
    expect((await occurrence(id)).paused_at).toBeNull();
  });

  it('at 59 minutes it stays paused; at 60 it returns to todo with its steps and time', async () => {
    const family = await setupFamily('return');
    const task = await family.createTask({ steps: 2 });
    const id = await family.createOccurrence(task, {
      extra: { status: 'paused', paused_at: minutesBefore(asOf, 59), completed_step_positions: [0] },
    });
    const before = await occurrence(id);

    expect(await job('return_paused', { family_id: family.familyId, as_of: asOf })).toBe(0);
    expect((await occurrence(id)).status).toBe('paused');

    await admin.from('occurrences').update({ paused_at: minutesBefore(asOf, 60) }).eq('id', id);
    expect(await job('return_paused', { family_id: family.familyId, as_of: asOf })).toBe(1);
    expect(await occurrence(id)).toMatchObject({
      status: 'todo',
      paused_at: null,
      completed_step_positions: [0],
      scheduled_at: before.scheduled_at,
    });
    expect(await alertsOf(id)).toEqual([{ kind: 'returned_to_todo', delivery: 'digest' }]);
    const audit = await admin.from('audit_log').select('actor_id, action').eq('entity_id', id).single();
    expect(audit.data).toEqual({ actor_id: null, action: 'return_to_todo' });
  });
});

describe('generate_today', () => {
  it('creates today’s occurrences of active tasks, once; paused and canceled ones get none', async () => {
    const family = await setupFamily('generate');
    const active = await family.createTask({ crystals: 2 });
    const paused = await family.createTask();
    const canceled = await family.createTask();
    const notToday = await family.createTask();
    await admin.from('tasks').update({ status: 'paused' }).eq('id', paused);
    await admin.from('tasks').update({ status: 'canceled' }).eq('id', canceled);
    await admin
      .from('tasks')
      .update({ days_of_week: [(dayOfWeek(today) + 1) % 7] })
      .eq('id', notToday);

    expect(await job('generate_today', { family_id: family.familyId, as_of: asOf })).toBe(2);
    await job('generate_today', { family_id: family.familyId, as_of: asOf });

    const generated = await occurrencesOf(active);
    expect(generated).toHaveLength(1);
    expect(generated[0]).toMatchObject({ day: today, status: 'todo', crystals: 2 });
    for (const taskId of [paused, canceled, notToday]) expect(await occurrencesOf(taskId)).toEqual([]);
  });
});

describe('run_family_jobs', () => {
  it('with tomorrow’s as_of closes today and generates tomorrow', async () => {
    const family = await setupFamily('turn');
    const task = await family.createTask();
    await job('generate_today', { family_id: family.familyId, as_of: asOf });

    const summary = await job<Record<string, number>>('run_family_jobs', {
      family_id: family.familyId,
      as_of: asOfTomorrow,
    });
    expect(summary).toMatchObject({ closed: 1, returned: 0, generated: 1, approved: 0 });
    expect((await occurrencesOf(task)).map(({ day, status }) => ({ day, status }))).toEqual([
      { day: today, status: 'not_done' },
      { day: addDays(today, 1), status: 'todo' },
    ]);
  });

  it('approves what waited 24h, only in its own family', async () => {
    const family = await setupFamily('approve');
    const otherFamily = await setupFamily('approve-other');
    const awaiting = { status: 'awaiting_confirmation', awaiting_confirmation_since: minutesBefore(asOf, 25 * 60) };
    const mine = await family.createOccurrence(await family.createTask({ needsConfirmation: true }), {
      needsConfirmation: true,
      extra: awaiting,
    });
    const theirs = await otherFamily.createOccurrence(await otherFamily.createTask({ needsConfirmation: true }), {
      needsConfirmation: true,
      extra: awaiting,
    });

    const summary = await job<Record<string, number>>('run_family_jobs', { family_id: family.familyId, as_of: asOf });
    expect(summary.approved).toBe(1);
    expect(await occurrence(mine)).toMatchObject({ status: 'done', approved_by: null });
    expect((await occurrence(theirs)).status).toBe('awaiting_confirmation');
  });
});

describe('same-day reactivation', () => {
  it('pausing and reactivating a task brings today’s occurrence back; a guardian’s cancel stays', async () => {
    const family = await setupFamily('reactivate');
    const guardian = await signIn(family.guardian.email);
    const task = (title: string) => ({
      child_id: family.child.profileId,
      title,
      icon: 'star',
      category: 'home',
      days_of_week: [0, 1, 2, 3, 4, 5, 6],
      time_of_day: '20:00',
    });
    const setStatus = (taskId: string, status: string, version: number) =>
      act(guardian, 'set_task_status', { task_id: taskId, status, expected_version: version });

    const reactivated = await act<{ id: string }>(guardian, 'save_task', { task: task('Regar as plantas') });
    const [first] = await occurrencesOf(reactivated.id);
    await setStatus(reactivated.id, 'paused', 1);
    expect(await occurrence(first?.id as string)).toMatchObject({ status: 'canceled', canceled_reason: 'task_changed' });
    await setStatus(reactivated.id, 'active', 2);
    expect(await occurrence(first?.id as string)).toMatchObject({ status: 'todo', canceled_reason: null });
    const audit = await admin
      .from('audit_log')
      .select('actor_id')
      .eq('entity_id', first?.id as string)
      .eq('action', 'reactivate')
      .single();
    expect(audit.data).toEqual({ actor_id: family.guardian.profileId });

    const byGuardian = await act<{ id: string }>(guardian, 'save_task', { task: task('Dar comida ao gato') });
    const [occurrenceByGuardian] = await occurrencesOf(byGuardian.id);
    await act(guardian, 'cancel_occurrence', { occurrence_id: occurrenceByGuardian?.id });
    await setStatus(byGuardian.id, 'paused', 1);
    await setStatus(byGuardian.id, 'active', 2);
    expect(await occurrence(occurrenceByGuardian?.id as string)).toMatchObject({
      status: 'canceled',
      canceled_reason: null,
    });
  });
});

describe('reactivation by the system', () => {
  it('generate_today reactivates an occurrence canceled because the task changed', async () => {
    const family = await setupFamily('reactivate-system');
    const task = await family.createTask();
    const changed = await family.createOccurrence(task, {
      extra: { status: 'canceled', canceled_reason: 'task_changed' },
    });

    await job('generate_today', { family_id: family.familyId, as_of: asOf });
    expect(await occurrence(changed)).toMatchObject({ status: 'todo', canceled_reason: null });
    const audit = await admin.from('audit_log').select('actor_id, action').eq('entity_id', changed).single();
    expect(audit.data).toEqual({ actor_id: null, action: 'reactivate' });
  });
});

describe('run_all_families', () => {
  it('a family with broken data does not stop the others', async () => {
    const broken = await setupFamily('broken');
    const healthy = await setupFamily('healthy');
    await admin.from('families').update({ timezone: 'Not/AZone' }).eq('id', broken.familyId);
    const brokenYesterday = await broken.createOccurrence(await broken.createTask(), { day: addDays(today, -1) });
    const healthyYesterday = await healthy.createOccurrence(await healthy.createTask(), { day: addDays(today, -1) });

    expect(await job('run_all_families', {})).toBeGreaterThanOrEqual(1);
    expect((await occurrence(healthyYesterday)).status).toBe('not_done');
    expect((await occurrence(brokenYesterday)).status).toBe('todo');
  });

  it('is not callable by a signed-in user', async () => {
    const family = await setupFamily('no-call');
    const guardian = await signIn(family.guardian.email);
    const { error } = await guardian.rpc('run_all_families');
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});

describe('run_demo_jobs', () => {
  it('runs the jobs of a demo family; not_allowed_for_actor elsewhere and for a child', async () => {
    const demo = await setupFamily('demo');
    const { error } = await admin.from('families').update({ is_demo: true }).eq('id', demo.familyId);
    if (error) throw error;
    const yesterday = await demo.createOccurrence(await demo.createTask(), { day: addDays(today, -1) });
    const [guardian, child] = await Promise.all([signIn(demo.guardian.email), signIn(demo.child.email)]);

    const summary = await act<Record<string, number>>(guardian, 'run_demo_jobs', { as_of: asOf });
    expect(summary.closed).toBe(1);
    expect((await occurrence(yesterday)).status).toBe('not_done');

    expectRuleError((await call(child, 'run_demo_jobs', { as_of: asOf })).error, 'not_allowed_for_actor');
    const regular = await setupFamily('not-demo');
    const regularGuardian = await signIn(regular.guardian.email);
    expectRuleError((await call(regularGuardian, 'run_demo_jobs', { as_of: asOf })).error, 'not_allowed_for_actor');
  });

  it('a guardian cannot turn a family into a demo', async () => {
    const family = await setupFamily('demo-flag');
    const guardian = await signIn(family.guardian.email);
    const { error } = await guardian.from('families').update({ is_demo: true }).eq('id', family.familyId);
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});

describe('pg_cron', () => {
  it('schedules run-family-jobs every 15 minutes', async () => {
    const jobs = await job<{ jobname: string; schedule: string; command: string; active: boolean }[]>('cron_jobs', {});
    expect(jobs).toContainEqual({
      jobname: 'run-family-jobs',
      schedule: '*/15 * * * *',
      command: 'select public.run_all_families()',
      active: true,
    });
  });
});
