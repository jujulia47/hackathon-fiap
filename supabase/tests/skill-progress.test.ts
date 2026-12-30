// Integration tests of list_skill_progress (B5-2): the child's active skills with the level and the
// latest footprints (mark, weight, task), the days practiced this week, and who may read them.
// They run against the local Supabase.
import { addDays } from '@hackathon/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { act, call, createTimezoneFamily, expectRuleError, occurrenceFixtures, today } from './occurrence-fixtures';
import { admin, cleanup, createChild, createGuardian, runId, signIn, type TestProfile } from './support';

interface FootprintJson {
  id: string;
  occurrence_id: string;
  mark: string | null;
  weight: number;
  day: string;
  task_title: string;
  task_icon: string;
  task_category: string;
}

interface Progress {
  skill_id: string;
  skill_key: string | null;
  name: string;
  icon: string;
  level: string;
  level_changed_at: string | null;
  days_practiced: number;
  footprints: FootprintJson[];
  level_dropped: boolean;
}

let familyId: string;
let ana: TestProfile;
let lia: TestProfile;
let caio: TestProfile;
let otherGuardian: TestProfile;
const clients = {} as Record<'ana' | 'lia' | 'caio' | 'otherGuardian', SupabaseClient>;
const fixtures = occurrenceFixtures(() => ({ familyId, guardianProfileId: ana.profileId, defaultChildId: lia.profileId }));

beforeAll(async () => {
  familyId = await createTimezoneFamily(`Progress ${runId}`);
  ana = await createGuardian(familyId, 'progress-ana');
  lia = await createChild(familyId, 'progress-lia');
  caio = await createChild(familyId, 'progress-caio');
  const otherFamily = await createTimezoneFamily(`Progress other ${runId}`);
  otherGuardian = await createGuardian(otherFamily, 'progress-other');
  clients.ana = await signIn(ana.email);
  clients.lia = await signIn(lia.email);
  clients.caio = await signIn(caio.email);
  clients.otherGuardian = await signIn(otherGuardian.email);
});

afterAll(cleanup);

const progressOf = (client: SupabaseClient, childId: string, maxFootprints?: number) =>
  act<Progress[]>(client, 'list_skill_progress', {
    child_id: childId,
    ...(maxFootprints === undefined ? {} : { max_footprints: maxFootprints }),
  });

describe('list_skill_progress', () => {
  it('the active skills with the level and the latest footprints, newest first, with mark, weight and task', async () => {
    const organization = await fixtures.createSkill('Organização');
    const school = await fixtures.createSkill('Escola');
    const resting = await fixtures.createSkill('Desativada');
    const backpack = await fixtures.createTask({
      childId: lia.profileId,
      skills: [
        { skillId: organization, primary: true },
        { skillId: school, primary: false },
      ],
    });
    await admin.from('tasks').update({ title: 'Preparar a mochila', icon: 'backpack', category: 'school' }).eq('id', backpack);
    const skillRows = await admin.from('child_skills').insert([
      { child_id: lia.profileId, skill_id: organization, level: 'with_reminder', active: true },
      { child_id: lia.profileId, skill_id: school, level: 'with_help', active: true },
      { child_id: lia.profileId, skill_id: resting, level: 'with_help', active: false },
    ]);
    expect(skillRows.error).toBeNull();
    const done = (mark: string) => ({
      status: 'done' as const,
      mark,
      footprints: [
        { skillId: organization, weight: 1 },
        { skillId: school, weight: 0.5 },
      ],
    });
    await fixtures.createOccurrence(backpack, { childId: lia.profileId, day: addDays(today, -3), finished: done('helped') });
    await fixtures.createOccurrence(backpack, { childId: lia.profileId, day: addDays(today, -2), finished: { status: 'not_done' } });
    // The history inserted as the closes leave it; today's completes for real.
    await fixtures.createOccurrence(backpack, { childId: lia.profileId, day: addDays(today, -1), finished: done('reminded') });
    const todays = await fixtures.createOccurrence(backpack, { childId: lia.profileId });
    await act(clients.lia, 'start_occurrence', { occurrence_id: todays });
    await act(clients.lia, 'complete_occurrence', { occurrence_id: todays });

    const progress = await progressOf(clients.lia, lia.profileId);
    expect(progress.map((skill) => skill.skill_id)).toEqual([school, organization]);
    const organizationProgress = progress.find((skill) => skill.skill_id === organization)!;
    expect(organizationProgress).toMatchObject({ name: `Organização ${runId}`, icon: 'star', level: 'with_reminder', skill_key: null });
    expect(organizationProgress.footprints.map((footprint) => [footprint.day, footprint.mark, footprint.weight])).toEqual([
      [today, 'independent', 1],
      [addDays(today, -1), 'reminded', 1],
      [addDays(today, -2), null, 1],
      [addDays(today, -3), 'helped', 1],
    ]);
    expect(organizationProgress.footprints[0]).toMatchObject({
      occurrence_id: todays,
      task_title: 'Preparar a mochila',
      task_icon: 'backpack',
      task_category: 'school',
    });
    // The secondary skill: half footprints.
    const schoolProgress = progress.find((skill) => skill.skill_id === school)!;
    expect(schoolProgress.footprints.map((footprint) => footprint.weight)).toEqual([0.5, 0.5, 0.5, 0.5]);
    expect(schoolProgress.level).toBe('with_help');
    // Practiced this week: the days with a done footprint (the not done one does not count).
    expect(organizationProgress.days_practiced).toBe(3);
  });

  it('a corrected footprint leaves the trail; at most max_footprints (1 to 30)', async () => {
    const skill = await fixtures.createSkill('Correção');
    const taskId = await fixtures.createTask({ childId: caio.profileId, skills: [{ skillId: skill, primary: true }] });
    for (let day = -20; day <= -1; day++) {
      await fixtures.createOccurrence(taskId, {
        childId: caio.profileId,
        day: addDays(today, day),
        finished: { status: 'done', mark: 'independent', footprints: [{ skillId: skill, weight: 1 }] },
      });
    }
    const todays = await fixtures.createOccurrence(taskId, { childId: caio.profileId });
    await act(clients.caio, 'start_occurrence', { occurrence_id: todays });
    await act(clients.caio, 'complete_occurrence', { occurrence_id: todays });
    const footprintsNow = async (max?: number) =>
      (await progressOf(clients.ana, caio.profileId, max)).find((entry) => entry.skill_id === skill)!.footprints;
    expect((await footprintsNow())[0]!.occurrence_id).toBe(todays);
    expect(await footprintsNow()).toHaveLength(12);
    expect(await footprintsNow(0)).toHaveLength(1);
    expect(await footprintsNow(100)).toHaveLength(21);

    await act(clients.ana, 'correct_occurrence', { occurrence_id: todays, reason: 'Ficou faltando' });
    expect((await footprintsNow())[0]!.day).toBe(addDays(today, -1));
  });

  it("level_dropped: the skill's last level change for this child was a level_down (the map's light fog, B5-3)", async () => {
    const skill = await fixtures.createSkill('Queda');
    const skillRow = await admin.from('child_skills').insert({ child_id: caio.profileId, skill_id: skill, level: 'with_reminder', active: true });
    expect(skillRow.error).toBeNull();
    const droppedNow = async () => (await progressOf(clients.caio, caio.profileId)).find((entry) => entry.skill_id === skill)!.level_dropped;
    expect(await droppedNow()).toBe(false);

    // The engine's lines (B5-1 writes them in recalculate_skill_levels), in time order.
    const move = async (action: 'level_up' | 'level_down', childId: string, minutesAgo: number) => {
      const { error } = await admin.from('audit_log').insert({
        family_id: familyId,
        action,
        entity: 'skill',
        entity_id: skill,
        after: { child_id: childId, skill_id: skill },
        created_at: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
      });
      expect(error).toBeNull();
    };
    await move('level_up', caio.profileId, 30);
    await move('level_down', caio.profileId, 20);
    expect(await droppedNow()).toBe(true);
    // Another child's move of the same skill does not count for Caio.
    await move('level_up', lia.profileId, 10);
    expect(await droppedNow()).toBe(true);
    await move('level_up', caio.profileId, 5);
    expect(await droppedNow()).toBe(false);
  });

  it('the child reads their own, a guardian the family\'s; a sibling and another family get not_found', async () => {
    expect(await progressOf(clients.ana, lia.profileId)).not.toHaveLength(0);
    expectRuleError((await call(clients.caio, 'list_skill_progress', { child_id: lia.profileId })).error, 'not_found');
    expectRuleError((await call(clients.otherGuardian, 'list_skill_progress', { child_id: lia.profileId })).error, 'not_found');
    expectRuleError((await call(clients.ana, 'list_skill_progress', { child_id: ana.profileId })).error, 'not_found');
  });

  it('the tables of the trail: a child reads only their own footprints and levels', async () => {
    const own = await clients.lia.from('footprints').select('child_id');
    expect(new Set((own.data ?? []).map((row) => row.child_id))).toEqual(new Set([lia.profileId]));
    expect((await clients.lia.from('child_skills').select('child_id').eq('child_id', caio.profileId)).data).toEqual([]);
    expect((await clients.otherGuardian.from('footprints').select('id').eq('child_id', lia.profileId)).data).toEqual([]);
  });
});
