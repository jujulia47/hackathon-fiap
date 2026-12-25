// Integration tests against the local Supabase.
import { readVersionConflictDetail, type ChildMember, type Skill } from '@hackathon/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  birthMonthYearsAgo,
  cleanup,
  expectFail,
  expectOk,
  signedInClient,
  trackFamily,
} from '../test-support';
import { SupabaseFamilyRepository } from '../family/supabase-family-repository';
import { SupabaseOccurrenceRepository } from './supabase-occurrence-repository';
import { SupabaseTaskRepository } from './supabase-task-repository';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

let tasks: SupabaseTaskRepository;
let occurrences: SupabaseOccurrenceRepository;
let child: ChildMember;
let guardianId: string;
let timezone: string;

beforeAll(async () => {
  const { client } = await signedInClient('tasks');
  const family = new SupabaseFamilyRepository(client);
  const context = expectOk(await family.createFamily({ familyName: 'Família Reis', displayName: 'Ana', avatarColor: 'teal' }));
  trackFamily(context.family.id);
  guardianId = context.profile.id;
  timezone = context.family.timezone;
  child = expectOk(await family.addChild({ displayName: 'Lia', birthMonth: birthMonthYearsAgo(9), mode: 'child', avatarColor: 'gold' }));
  tasks = new SupabaseTaskRepository(client);
  occurrences = new SupabaseOccurrenceRepository(client);
});

afterAll(cleanup);

describe('SupabaseTaskRepository', () => {
  it('saves a task with steps and skills, reads it back in camelCase', async () => {
    const skills = expectOk(await tasks.listSkills({ mode: 'child' }));
    const school = skills.find((skill) => skill.key === 'school') as Skill;
    const time = skills.find((skill) => skill.key === 'time') as Skill;

    const saved = expectOk(
      await tasks.saveTask({
        childId: child.id,
        title: 'Arrumar a mochila',
        icon: 'backpack',
        category: 'school',
        crystals: 3,
        daysOfWeek: EVERY_DAY,
        timeOfDay: '20:00',
        steps: ['Separar os cadernos', 'Fechar o zíper'],
        skills: [
          { skillId: time.id, isPrimary: false },
          { skillId: school.id, isPrimary: true },
        ],
      }),
    );
    expect(saved).toMatchObject({
      childId: child.id,
      title: 'Arrumar a mochila',
      category: 'school',
      needsConfirmation: false,
      confirmationReleasedBy: null,
      crystals: 3,
      timerMinutes: null,
      daysOfWeek: EVERY_DAY,
      timeOfDay: '20:00',
      dueDate: null,
      status: 'active',
      version: 1,
      createdBy: guardianId,
    });

    expect(expectOk(await tasks.getTask(saved.id))).toMatchObject({
      id: saved.id,
      steps: ['Separar os cadernos', 'Fechar o zíper'],
      skills: [
        { skillId: school.id, isPrimary: true },
        { skillId: time.id, isPrimary: false },
      ],
    });
  });

  it('an update with a stale version is version_conflict, with the detail read by the core', async () => {
    const saved = expectOk(
      await tasks.saveTask({ childId: child.id, title: 'Escovar os dentes', icon: 'tooth', category: 'self_care', daysOfWeek: EVERY_DAY, timeOfDay: '08:00' }),
    );
    const input = { ...saved, title: 'Escovar os dentes bem' };
    expectOk(await tasks.saveTask(input, saved.version));

    const error = expectFail(await tasks.saveTask({ ...input, title: 'Outra mudança' }, saved.version));
    expect(error).toMatchObject({ kind: 'rule', code: 'version_conflict' });
    const detail = error.kind === 'rule' ? readVersionConflictDetail(error.detail) : undefined;
    expect(detail).toEqual({ currentVersion: saved.version + 1, updatedBy: guardianId, updatedByName: 'Ana', updatedAt: expect.any(String) });
  });

  it('pauses a task and filters the list by child and status', async () => {
    const saved = expectOk(
      await tasks.saveTask({ childId: child.id, title: 'Regar as plantas', icon: 'plant', category: 'home', daysOfWeek: [6], timeOfDay: '10:00' }),
    );
    const paused = expectOk(await tasks.setTaskStatus({ taskId: saved.id, status: 'paused', expectedVersion: saved.version }));
    expect(paused).toMatchObject({ status: 'paused', version: saved.version + 1 });

    const pausedList = expectOk(await tasks.listTasks({ childId: child.id, statuses: ['paused'] }));
    expect(pausedList.map((task) => task.id)).toEqual([saved.id]);
    const active = expectOk(await tasks.listTasks({ childId: child.id, statuses: ['active'] }));
    expect(active.map((task) => task.id)).not.toContain(saved.id);
  });

  it('listTasks brings the child and the primary skill in the same query', async () => {
    const skills = expectOk(await tasks.listSkills({ mode: 'child' }));
    const home = skills.find((skill) => skill.key === 'home') as Skill;
    const organization = skills.find((skill) => skill.key === 'organization') as Skill;
    const chosen = expectOk(
      await tasks.saveTask({
        childId: child.id,
        title: 'Guardar os brinquedos',
        icon: 'broom',
        category: 'home',
        daysOfWeek: [1, 3, 5],
        timeOfDay: '18:00',
        skills: [
          { skillId: home.id, isPrimary: false },
          { skillId: organization.id, isPrimary: true },
        ],
      }),
    );
    // No skills sent: the default skill of the category becomes the primary one.
    const byDefault = expectOk(
      await tasks.saveTask({ childId: child.id, title: 'Fazer a lição', icon: 'book', category: 'school', daysOfWeek: [1], timeOfDay: '15:00' }),
    );

    const list = expectOk(await tasks.listTasks({ childId: child.id }));
    expect(list.find((task) => task.id === chosen.id)).toMatchObject({
      title: 'Guardar os brinquedos',
      child: { displayName: 'Lia', avatarColor: 'gold' },
      primarySkill: { id: organization.id, key: 'organization', name: organization.name },
    });
    expect(list.find((task) => task.id === byDefault.id)?.primarySkill).toMatchObject({ key: 'school' });
    // Ordered by time of day.
    const times = list.map((task) => task.timeOfDay);
    expect(times).toEqual([...times].sort());
  });

  it('getTask of a task that does not exist is not_found', async () => {
    expect(expectFail(await tasks.getTask('00000000-0000-0000-0000-000000000000'))).toEqual({ kind: 'rule', code: 'not_found' });
  });

  it('listSkills by mode: Dinheiro only for teens', async () => {
    const forChild = expectOk(await tasks.listSkills({ mode: 'child' })).map((skill) => skill.key);
    const forTeen = expectOk(await tasks.listSkills({ mode: 'teen' })).map((skill) => skill.key);
    expect(forChild).not.toContain('money');
    expect(forTeen).toContain('money');
    expect(expectOk(await tasks.listSkills())[0]).toEqual({
      id: expect.any(String),
      key: expect.any(String),
      name: expect.any(String),
      icon: expect.any(String),
      description: expect.any(String),
      modes: expect.any(Array),
      isDefault: true,
    });
  });
});

describe('SupabaseOccurrenceRepository', () => {
  it("lists today's occurrence of a task due every day", async () => {
    const saved = expectOk(
      await tasks.saveTask({ childId: child.id, title: 'Ler um capítulo', icon: 'book', category: 'school', daysOfWeek: EVERY_DAY, timeOfDay: '23:59' }),
    );
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
    const list = expectOk(await occurrences.listOccurrences({ childIds: [child.id], from: today, to: today }));
    expect(list.find((occurrence) => occurrence.taskId === saved.id)).toMatchObject({
      childId: child.id,
      day: today,
      status: 'todo',
      postponeCount: 0,
      completedStepPositions: [],
      canceledReason: null,
      version: expect.any(Number),
      // The task, read in the same query.
      task: { title: 'Ler um capítulo', icon: 'book', category: 'school', stepCount: 0 },
    });
  });

  it('counts the steps of the task in the same query', async () => {
    const saved = expectOk(
      await tasks.saveTask({
        childId: child.id,
        title: 'Preparar a mochila',
        icon: 'backpack',
        category: 'school',
        daysOfWeek: EVERY_DAY,
        timeOfDay: '23:58',
        steps: ['Separar os cadernos', 'Guardar o estojo', 'Fechar o zíper'],
      }),
    );
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
    const list = expectOk(await occurrences.listOccurrences({ childIds: [child.id], from: today, to: today }));
    expect(list.find((occurrence) => occurrence.taskId === saved.id)?.task.stepCount).toBe(3);
  });

  it('no children, no query: an empty list', async () => {
    expect(expectOk(await occurrences.listOccurrences({ childIds: [], from: '2026-01-01', to: '2026-01-31' }))).toEqual([]);
  });
});
