// Integration test against the local Supabase (B4-4): the guardian builds a choice group through
// the repository, the child's paired phone reads the day with the group (the options carry the
// group; the group day comes with its kind and title), chooses, orders, and hears the change of the
// group day through Realtime. The guardian's family channel hears choice_group_days too.
import type { ChildMember, ChildDaySubscription, FamilyLiveSource } from '@hackathon/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signInAnonymously } from '@hackathon/infrastructure';
import { SupabaseDeviceRepository } from '../devices/supabase-device-repository';
import { SupabaseFamilyLiveRepository } from '../family/supabase-family-live-repository';
import { SupabaseFamilyRepository } from '../family/supabase-family-repository';
import {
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
import { SupabaseChoiceGroupRepository } from './supabase-choice-group-repository';
import { SupabaseOccurrenceRepository } from './supabase-occurrence-repository';
import { SupabaseTaskRepository } from './supabase-task-repository';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const JOIN_MS = 30_000;
const WAIT_MS = 10_000;
const TEST_MS = 90_000;

let groups: SupabaseChoiceGroupRepository;
let tasks: SupabaseTaskRepository;
let devices: SupabaseDeviceRepository;
let live: SupabaseFamilyLiveRepository;
let familyId: string;
let lia: ChildMember;
const subscriptions: ChildDaySubscription[] = [];
// The family's timezone, as createFamily sets it.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

async function pairedPhone(childId: string) {
  const client = newPhoneClient();
  const { userId } = await signInAnonymously(client);
  trackUser(userId);
  const { code } = expectOk(await devices.createPairingCode(childId));
  expectOk(await new SupabaseDeviceRepository(client).pairDevice({ code, platform: 'android' }));
  return new SupabaseOccurrenceRepository(client);
}

const within = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`nothing in ${ms}ms`)), ms))]);

beforeAll(async () => {
  const { client } = await signedInClient('choice-guardian');
  const family = new SupabaseFamilyRepository(client);
  const context = expectOk(await family.createFamily({ familyName: 'Família Rocha', displayName: 'Ana', avatarColor: 'teal' }));
  familyId = context.family.id;
  trackFamily(familyId);
  lia = expectOk(await family.addChild({ displayName: 'Lia', birthMonth: birthMonthYearsAgo(8), mode: 'child', avatarColor: 'forest' }));
  groups = new SupabaseChoiceGroupRepository(client);
  tasks = new SupabaseTaskRepository(client);
  devices = new SupabaseDeviceRepository(client);
  live = new SupabaseFamilyLiveRepository(client);
  let warmUps = 0;
  await warmUpRealtime(client, () =>
    tasks.saveTask({ childId: lia.id, title: `Aquecer ${++warmUps}`, icon: 'star', category: 'home', daysOfWeek: EVERY_DAY, timeOfDay: '23:00' }),
  );
}, 90_000);

afterAll(async () => {
  await Promise.all(subscriptions.map((subscription) => subscription.unsubscribe()));
  await cleanup();
});

describe('choice groups through the repositories', () => {
  it('saves, lists and removes a group; an invalid one is invalid_input', async () => {
    const existing = expectOk(
      await tasks.saveTask({ childId: lia.id, title: 'Dobrar as toalhas', icon: 'shirt', category: 'home', daysOfWeek: [1], timeOfDay: '07:00' }),
    );
    const group = expectOk(
      await groups.saveChoiceGroup({
        childId: lia.id,
        kind: 'one_of_three',
        title: 'Ajudar em casa',
        daysOfWeek: EVERY_DAY,
        timeOfDay: '22:00',
        options: [{ task: { title: 'Regar as plantas', icon: 'plant', category: 'home', crystals: 5 } }, { taskId: existing.id }],
      }),
    );
    expect(group).toMatchObject({ kind: 'one_of_three', title: 'Ajudar em casa', timeOfDay: '22:00', daysOfWeek: EVERY_DAY, status: 'active', version: 1 });
    expect(group.options).toEqual([
      { taskId: expect.any(String), position: 0 },
      { taskId: existing.id, position: 1 },
    ]);
    const listed = expectOk(await groups.listChoiceGroups({ childId: lia.id, statuses: ['active'] }));
    expect(listed.find((item) => item.id === group.id)?.options.map((option) => option.taskId)).toEqual(group.options.map((option) => option.taskId));

    const invalid = expectFail(
      await groups.saveChoiceGroup({ childId: lia.id, kind: 'order', title: 'Uma só', daysOfWeek: [1], timeOfDay: '08:00', options: [{ taskId: existing.id }] }),
    );
    expect(invalid).toMatchObject({ kind: 'rule', code: 'invalid_input' });

    const removed = expectOk(await groups.removeChoiceGroup(group.id, group.version));
    expect(removed).toMatchObject({ status: 'canceled', options: [] });
  });

  it('the phone reads the group of the day, chooses, orders, and hears the change live', async () => {
    const oneOfThree = expectOk(
      await groups.saveChoiceGroup({
        childId: lia.id,
        kind: 'one_of_three',
        title: 'Sábado',
        daysOfWeek: EVERY_DAY,
        timeOfDay: '22:30',
        options: [
          { task: { title: 'Pôr a mesa', icon: 'star', category: 'home' } },
          { task: { title: 'Regar', icon: 'plant', category: 'home' } },
        ],
      }),
    );
    const order = expectOk(
      await groups.saveChoiceGroup({
        childId: lia.id,
        kind: 'order',
        title: 'Depois da escola',
        daysOfWeek: EVERY_DAY,
        timeOfDay: '22:40',
        options: [
          { task: { title: 'Lição', icon: 'book', category: 'school' } },
          { task: { title: 'Mochila', icon: 'backpack', category: 'school' } },
        ],
      }),
    );
    const phone = await pairedPhone(lia.id);
    const range = { childIds: [lia.id], from: today, to: today };

    const days = expectOk(await phone.listChoiceDays(range));
    const choiceDay = days.find((day) => day.groupId === oneOfThree.id)!;
    const orderDay = days.find((day) => day.groupId === order.id)!;
    expect(choiceDay).toMatchObject({ day: today, chosenOccurrenceId: null, group: { kind: 'one_of_three', title: 'Sábado' } });
    expect(orderDay).toMatchObject({ childOrder: null, group: { kind: 'order', title: 'Depois da escola' } });

    const occurrences = expectOk(await phone.listOccurrences(range));
    const optionsOf = (groupId: string) =>
      occurrences.filter((item) => item.task.choiceGroupId === groupId).sort((a, b) => a.task.choicePosition! - b.task.choicePosition!);
    const [table, water] = optionsOf(oneOfThree.id);
    expect([table?.task.title, water?.task.title]).toEqual(['Pôr a mesa', 'Regar']);

    // Starting before choosing is refused.
    expect(expectFail(await phone.startOccurrence(table!.id))).toMatchObject({ kind: 'rule', code: 'choice_required' });

    // The phone hears its group day change.
    let notify = () => {};
    const heard = new Promise<void>((resolve) => (notify = resolve));
    await within(
      new Promise<void>((resolve, reject) => {
        subscriptions.push(phone.subscribeToChildDay(lia.id, notify, (status) => (status === 'subscribed' ? resolve() : reject(new Error(status)))));
      }),
      JOIN_MS,
    );
    // And the guardian's family channel, the choice_group_days source.
    const sources: FamilyLiveSource[] = [];
    let guardianHeard = () => {};
    const guardianHears = new Promise<void>((resolve) => (guardianHeard = resolve));
    await within(
      new Promise<void>((resolve, reject) => {
        subscriptions.push(
          live.subscribeToFamily(
            familyId,
            (source) => {
              sources.push(source);
              if (source === 'choice_group_days') guardianHeard();
            },
            (status) => (status === 'subscribed' ? resolve() : reject(new Error(status))),
          ),
        );
      }),
      JOIN_MS,
    );

    const chosen = expectOk(await phone.chooseOption({ choiceDayId: choiceDay.id, occurrenceId: water!.id }));
    expect(chosen.chosenOccurrenceId).toBe(water!.id);
    await within(heard, WAIT_MS);
    await within(guardianHears, WAIT_MS);
    const after = expectOk(await phone.listOccurrences(range));
    expect(after.find((item) => item.id === table!.id)).toMatchObject({ status: 'canceled', canceledReason: 'not_chosen' });

    expectOk(await phone.startOccurrence(water!.id));
    expect(expectFail(await phone.chooseOption({ choiceDayId: choiceDay.id, occurrenceId: table!.id }))).toMatchObject({
      kind: 'rule',
      code: 'choice_locked',
    });

    const ids = optionsOf(order.id).map((item) => item.id).reverse();
    expect(expectOk(await phone.setOrder({ choiceDayId: orderDay.id, occurrenceIds: ids })).childOrder).toEqual(ids);
  }, TEST_MS);
});
