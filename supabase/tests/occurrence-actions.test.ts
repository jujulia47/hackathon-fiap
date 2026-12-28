// Integration tests for the occurrence action functions, the settling of a done occurrence and
// the audit log. They run against the local Supabase (npx supabase start).
import { DEFAULT_RULES_CONFIG, addDays } from '@hackathon/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  act,
  call,
  createTimezoneFamily,
  expectRuleError,
  ledgerOf,
  levelOf,
  minutesFromNow,
  occurrenceFixtures,
  today,
} from './occurrence-fixtures';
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

interface TestFamily {
  familyId: string;
  guardian: TestProfile;
  secondGuardian: TestProfile;
  child: TestProfile;
  teen: TestProfile;
}

let family: TestFamily;
let otherGuardian: SupabaseClient;
let guardian: SupabaseClient;
let secondGuardian: SupabaseClient;
let child: SupabaseClient;
let teen: SupabaseClient;

const { createSkill, createTask, createOccurrence } = occurrenceFixtures(() => ({
  familyId: family.familyId,
  guardianProfileId: family.guardian.profileId,
  defaultChildId: family.child.profileId,
}));

beforeAll(async () => {
  const familyId = await createTimezoneFamily(`Actions family ${runId}`);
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
      .order('seq');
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

  it('rejects a time in the past or on another day (postpone_time_invalid), without using the limit', async () => {
    const occurrenceId = await createOccurrence(await createTask());
    const past = await call(child, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: minutesFromNow(-5),
    });
    expectRuleError(past.error, 'postpone_time_invalid');
    const tomorrow = await call(child, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: minutesFromNow(30 * 60),
    });
    expectRuleError(tomorrow.error, 'postpone_time_invalid');
    // The guardians too: no limit, but the same day.
    const byGuardian = await call(guardian, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: minutesFromNow(30 * 60),
    });
    expectRuleError(byGuardian.error, 'postpone_time_invalid');

    await act(child, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(60) });
  });

  it("an occurrence of another day cannot be postponed (only today's)", async () => {
    const occurrenceId = await createOccurrence(await createTask(), { day: addDays(today, 1) });
    const { error } = await call(guardian, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: minutesFromNow(60),
    });
    expectRuleError(error, 'postpone_time_invalid');
  });

  // B4-7: no exemption before the due date any more; the same limit per task in the day.
  it('one-off task before its due date: the same limit as a recurring one (child 1), and the time stays today', async () => {
    const occurrenceId = await createOccurrence(await createTask({ dueDate: addDays(today, 3) }));
    const nextDay = await call(child, 'postpone_occurrence', {
      occurrence_id: occurrenceId,
      new_time: minutesFromNow(30 * 60),
    });
    expectRuleError(nextDay.error, 'postpone_time_invalid');
    await act(child, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(60) });
    const { error } = await call(child, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(90) });
    expectRuleError(error, 'postpone_limit_reached');
  });

  it('one-off task, teen: two postpones, the third hits the limit; on the due date the same', async () => {
    for (const dueDate of [addDays(today, 2), today]) {
      const occurrenceId = await createOccurrence(await createTask({ childId: family.teen.profileId, dueDate }), {
        childId: family.teen.profileId,
      });
      await act(teen, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(60) });
      await act(teen, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(90) });
      const { error } = await call(teen, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(120) });
      expectRuleError(error, 'postpone_limit_reached');
    }
  });

  it('the limit is per task: postponing one task does not spend the limit of another', async () => {
    const first = await createOccurrence(await createTask());
    const second = await createOccurrence(await createTask({ dueDate: today }));
    await act(child, 'postpone_occurrence', { occurrence_id: first, new_time: minutesFromNow(60) });
    const other = await act(child, 'postpone_occurrence', { occurrence_id: second, new_time: minutesFromNow(60) });
    expect(other.child_postpone_count).toBe(1);
  });

  it('a paused occurrence can be postponed: back to todo, and it counts toward the limit', async () => {
    const occurrenceId = await createOccurrence(await createTask());
    await act(child, 'start_occurrence', { occurrence_id: occurrenceId });
    await act(child, 'pause_occurrence', { occurrence_id: occurrenceId });
    const postponed = await act(child, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(60) });
    expect([postponed.status, postponed.child_postpone_count]).toEqual(['todo', 1]);
    const { error } = await call(child, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(90) });
    expectRuleError(error, 'postpone_limit_reached');
  });

  it('a double tap is one postpone: the same time again changes nothing and does not spend the limit twice', async () => {
    const occurrenceId = await createOccurrence(await createTask({ childId: family.teen.profileId }), {
      childId: family.teen.profileId,
    });
    const newTime = minutesFromNow(60);
    const [first, second] = await Promise.all([
      act(teen, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: newTime }),
      act(teen, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: newTime }),
    ]);
    expect([first.child_postpone_count, second.child_postpone_count]).toEqual([1, 1]);
    const audit = await admin.from('audit_log').select('id').eq('entity_id', occurrenceId).eq('action', 'postpone');
    expect(audit.data).toHaveLength(1);
    // The teen still has the second postpone of the day.
    const again = await act(teen, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(90) });
    expect(again.child_postpone_count).toBe(2);
  });

  it("another family's guardian, or a sibling, gets not_found", async () => {
    const occurrenceId = await createOccurrence(await createTask());
    const other = await call(otherGuardian, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(60) });
    expectRuleError(other.error, 'not_found');
    const sibling = await call(teen, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: minutesFromNow(60) });
    expectRuleError(sibling.error, 'not_found');
  });

  it("a guardian's postpone reaches the other guardians in O que mudou, with the new time; never their own nor the child's", async () => {
    const task = await createTask();
    const occurrenceId = await createOccurrence(task);
    const newTime = minutesFromNow(60);
    await act(guardian, 'postpone_occurrence', { occurrence_id: occurrenceId, new_time: newTime });
    const byChildId = await createOccurrence(await createTask());
    await act(child, 'postpone_occurrence', { occurrence_id: byChildId, new_time: minutesFromNow(60) });

    type Notice = { action: string; entity_id: string; actor_name: string; task_id: string; scheduled_at: string | null };
    const seen = await act<Notice[]>(secondGuardian, 'list_system_notices', { max_count: 100 });
    const notice = seen.find((entry) => entry.action === 'postpone' && entry.entity_id === occurrenceId);
    expect(notice).toMatchObject({ task_id: task, actor_name: expect.any(String) });
    expect(new Date(notice!.scheduled_at!).getTime()).toBe(new Date(newTime).getTime());
    expect(seen.some((entry) => entry.entity_id === byChildId)).toBe(false);

    const own = await act<Notice[]>(guardian, 'list_system_notices', { max_count: 100 });
    expect(own.some((entry) => entry.action === 'postpone')).toBe(false);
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
