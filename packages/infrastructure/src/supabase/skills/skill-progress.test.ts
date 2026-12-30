// Integration test against the local Supabase: "Meu progresso" (B5-2) through the repository, as the
// phone and the web read it. The mapping (a not done footprint reads not_done, a secondary skill's
// footprint weighs 0.5); a sibling reads not_found; the child's phone hears a new footprint through
// Realtime, a sibling's phone does not.
import type { ChildDayChannelStatus, ChildDaySubscription, ChildMember } from '@hackathon/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signInAnonymously } from '@hackathon/infrastructure';
import { SupabaseDeviceRepository } from '../devices/supabase-device-repository';
import { SupabaseFamilyRepository } from '../family/supabase-family-repository';
import {
  admin,
  birthMonthYearsAgo,
  cleanup,
  expectFail,
  expectOk,
  newPhoneClient,
  signedInClient,
  trackFamily,
  trackUser,
  warmUpRealtime,
} from '../test-support';
import { SupabaseTaskRepository } from '../tasks/supabase-task-repository';
import { SupabaseSkillProgressRepository } from './supabase-skill-progress-repository';

const JOIN_MS = 30_000;
const WAIT_MS = 10_000;
const QUIET_MS = 2_000;
const TEST_MS = 90_000;

let familyId: string;
let guardian: SupabaseSkillProgressRepository;
let devices: SupabaseDeviceRepository;
let tasks: SupabaseTaskRepository;
let luisa: ChildMember;
let joao: ChildMember;
let organization: string;
let school: string;
let taskId: string;
let days = 0;
const subscriptions: ChildDaySubscription[] = [];

async function insertRow<T extends 'skills' | 'task_skills' | 'child_skills' | 'occurrences' | 'footprints'>(
  table: T,
  row: Record<string, unknown>,
) {
  const { data, error } = await admin.from(table).insert(row as never).select().single();
  expect(error).toBeNull();
  return data as unknown as { id: string };
}

async function pairedPhone(childId: string) {
  const client = newPhoneClient();
  const { userId } = await signInAnonymously(client);
  trackUser(userId);
  const { code } = expectOk(await devices.createPairingCode(childId));
  expectOk(await new SupabaseDeviceRepository(client).pairDevice({ code, platform: 'android' }));
  return new SupabaseSkillProgressRepository(client);
}

/** An occurrence some days back, finished as the closes leave it, with its footprints. */
async function finished(mark: 'independent' | 'reminded' | 'helped' | null) {
  days += 1;
  const day = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const occurrence = await insertRow('occurrences', {
    family_id: familyId,
    task_id: taskId,
    child_id: luisa.id,
    day,
    scheduled_at: new Date(Date.now() - days * 86_400_000).toISOString(),
    crystals: 0,
    needs_confirmation: false,
    status: mark === null ? 'not_done' : 'done',
    ...(mark === null ? {} : { mark, done_at: new Date().toISOString() }),
  });
  for (const [skillId, weight] of [
    [organization, 1],
    [school, 0.5],
  ] as const) {
    await insertRow('footprints', { family_id: familyId, occurrence_id: occurrence.id, child_id: luisa.id, skill_id: skillId, mark, weight });
  }
}

const within = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`nothing in ${ms}ms`)), ms))]);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function listen(phone: SupabaseSkillProgressRepository, childId: string) {
  let heard = 0;
  let notify = () => {};
  const first = new Promise<void>((resolve) => (notify = resolve));
  const live = new Promise<void>((resolve, reject) => {
    subscriptions.push(
      phone.subscribeToSkillProgress(
        childId,
        () => {
          heard += 1;
          notify();
        },
        (status: ChildDayChannelStatus) => (status === 'subscribed' ? resolve() : reject(new Error(`channel ${status}`))),
      ),
    );
  });
  return { live, first, count: () => heard };
}

beforeAll(async () => {
  const { client } = await signedInClient('progress-guardian');
  const family = new SupabaseFamilyRepository(client);
  const context = expectOk(await family.createFamily({ familyName: 'Família Prado', displayName: 'Ana', avatarColor: 'teal' }));
  familyId = context.family.id;
  trackFamily(familyId);
  luisa = expectOk(await family.addChild({ displayName: 'Luísa', birthMonth: birthMonthYearsAgo(8), mode: 'child', avatarColor: 'forest' }));
  joao = expectOk(await family.addChild({ displayName: 'João', birthMonth: birthMonthYearsAgo(10), mode: 'child', avatarColor: 'gold' }));
  guardian = new SupabaseSkillProgressRepository(client);
  devices = new SupabaseDeviceRepository(client);
  tasks = new SupabaseTaskRepository(client);
  const task = expectOk(
    await tasks.saveTask({ childId: luisa.id, title: 'Preparar a mochila', icon: 'backpack', category: 'school', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], timeOfDay: '23:00' }),
  );
  taskId = task.id;
  const skill = (name: string) => ({ family_id: familyId, name, icon: 'star', description: 'Test skill', modes: ['child', 'teen'] });
  organization = (await insertRow('skills', skill('Organização da Luísa'))).id;
  school = (await insertRow('skills', skill('Escola da Luísa'))).id;
  const { error } = await admin.from('child_skills').insert([
    { child_id: luisa.id, skill_id: organization, level: 'with_reminder', active: true },
    { child_id: luisa.id, skill_id: school, level: 'with_help', active: true },
  ]);
  expect(error).toBeNull();
  let warmUps = 0;
  await warmUpRealtime(client, () =>
    tasks.saveTask({ childId: luisa.id, title: `Aquecer ${++warmUps}`, icon: 'star', category: 'home', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], timeOfDay: '23:00' }),
  );
}, 90_000);

afterAll(async () => {
  await Promise.all(subscriptions.map((subscription) => subscription.unsubscribe()));
  await cleanup();
});

describe('SupabaseSkillProgressRepository', () => {
  it('the guardian reads the skills with level and footprints, newest first; a not done one reads not_done', async () => {
    await finished('independent');
    await finished(null);
    await finished('helped');

    const progress = expectOk(await guardian.listSkillProgress(luisa.id));
    const organizationProgress = progress.find((entry) => entry.skillId === organization)!;
    expect(organizationProgress).toMatchObject({ name: 'Organização da Luísa', key: null, icon: 'star', level: 'with_reminder', levelDropped: false });
    expect(organizationProgress.footprints.map((footprint) => [footprint.result, footprint.weight])).toEqual([
      ['independent', 1],
      ['not_done', 1],
      ['helped', 1],
    ]);
    expect(organizationProgress.footprints[0]!.task).toEqual({ title: 'Preparar a mochila', icon: 'backpack', category: 'school' });
    const schoolProgress = progress.find((entry) => entry.skillId === school)!;
    expect(schoolProgress.footprints.map((footprint) => footprint.weight)).toEqual([0.5, 0.5, 0.5]);
    expect(organizationProgress.daysPracticed).toBe(2);

    // João has only the default skills a new child gets, with no footprint yet.
    const joaoProgress = expectOk(await guardian.listSkillProgress(joao.id));
    expect(joaoProgress.length).toBeGreaterThan(0);
    expect(joaoProgress.every((entry) => entry.footprints.length === 0 && entry.daysPracticed === 0)).toBe(true);
    expect(joaoProgress.every((entry) => entry.key !== null)).toBe(true);
  });

  it("Luísa's phone hears her new footprint; João's phone, even asking for her rows, hears nothing and reads not_found", async () => {
    const luisaPhone = await pairedPhone(luisa.id);
    const joaoPhone = await pairedPhone(joao.id);
    expect(expectFail(await joaoPhone.listSkillProgress(luisa.id)).kind).toBe('rule');
    expect(expectOk(await luisaPhone.listSkillProgress(luisa.id)).map((entry) => entry.skillId)).toEqual(
      expect.arrayContaining([organization, school]),
    );

    const luisaListens = listen(luisaPhone, luisa.id);
    const joaoPeeks = listen(joaoPhone, luisa.id);
    await within(Promise.all([luisaListens.live, joaoPeeks.live]), JOIN_MS);

    await finished('reminded');
    await within(luisaListens.first, WAIT_MS);
    await sleep(QUIET_MS);
    expect(joaoPeeks.count()).toBe(0);
  }, TEST_MS);
});
