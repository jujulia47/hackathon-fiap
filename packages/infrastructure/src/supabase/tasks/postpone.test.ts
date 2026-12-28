// Integration test against the local Supabase (B4-5): postponing through the repository, as the
// phone and the web do. The guardian changes today's time (no limit) and the child's phone hears it
// on its day's channel; the child postpones once, the second is refused (child mode), and a time
// that already passed is postpone_time_invalid. The times come from the core's suggestions.
import { customPostponeBounds, instantAt, localDateTimeIn, postponeSuggestions, type ChildDaySubscription, type ChildMember } from '@hackathon/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signInAnonymously } from '@hackathon/infrastructure';
import { SupabaseDeviceRepository } from '../devices/supabase-device-repository';
import { SupabaseFamilyRepository } from '../family/supabase-family-repository';
import { birthMonthYearsAgo, cleanup, expectOk, newPhoneClient, signedInClient, trackFamily, trackUser, warmUpRealtime } from '../test-support';
import { SupabaseOccurrenceRepository } from './supabase-occurrence-repository';
import { SupabaseTaskRepository } from './supabase-task-repository';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const WAIT_MS = 10_000;

let tasks: SupabaseTaskRepository;
let devices: SupabaseDeviceRepository;
let guardianOccurrences: SupabaseOccurrenceRepository;
let timezone: string;
let luisa: ChildMember;
const subscriptions: ChildDaySubscription[] = [];

const today = () => localDateTimeIn(new Date(), timezone).date;

async function pairedPhone(childId: string) {
  const client = newPhoneClient();
  const { userId } = await signInAnonymously(client);
  trackUser(userId);
  const { code } = expectOk(await devices.createPairingCode(childId));
  expectOk(await new SupabaseDeviceRepository(client).pairDevice({ code, platform: 'android' }));
  return new SupabaseOccurrenceRepository(client);
}

async function todaysOccurrence(title: string) {
  const task = expectOk(
    await tasks.saveTask({ childId: luisa.id, title, icon: 'backpack', category: 'school', daysOfWeek: EVERY_DAY, timeOfDay: '23:59', crystals: 10 }),
  );
  const list = expectOk(await guardianOccurrences.listOccurrences({ childIds: [luisa.id], from: today(), to: today() }));
  const occurrence = list.find((item) => item.taskId === task.id);
  if (!occurrence) throw new Error('no occurrence today for the new task');
  return occurrence;
}

const within = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`nothing in ${ms}ms`)), ms))]);

beforeAll(async () => {
  const { client } = await signedInClient('postpone-guardian');
  const family = new SupabaseFamilyRepository(client);
  const context = expectOk(await family.createFamily({ familyName: 'Família Lima', displayName: 'Ana', avatarColor: 'teal' }));
  trackFamily(context.family.id);
  timezone = context.family.timezone;
  luisa = expectOk(await family.addChild({ displayName: 'Luísa', birthMonth: birthMonthYearsAgo(8), mode: 'child', avatarColor: 'forest' }));
  tasks = new SupabaseTaskRepository(client);
  devices = new SupabaseDeviceRepository(client);
  guardianOccurrences = new SupabaseOccurrenceRepository(client);
  let warmUps = 0;
  await warmUpRealtime(client, () =>
    tasks.saveTask({ childId: luisa.id, title: `Aquecer ${++warmUps}`, icon: 'star', category: 'home', daysOfWeek: EVERY_DAY, timeOfDay: '23:00' }),
  );
}, 90_000);

afterAll(async () => {
  await Promise.all(subscriptions.map((subscription) => subscription.unsubscribe()));
  await cleanup();
});

describe('postpone', () => {
  it("the guardian changes today's time and the phone hears it; the child postpones once, then the limit", async (context) => {
    // The suggestions are today's only: in the last minutes of the family's day there are none.
    const suggestions = postponeSuggestions(new Date(), timezone);
    if (suggestions.length < 2 || !customPostponeBounds(new Date(), timezone)) context.skip();
    const phone = await pairedPhone(luisa.id);
    const occurrence = await todaysOccurrence('Arrumar a mochila');

    let heard = () => {};
    const changed = new Promise<void>((resolve) => (heard = resolve));
    await new Promise<void>((resolve, reject) =>
      subscriptions.push(phone.subscribeToChildDay(luisa.id, () => heard(), (status) => (status === 'subscribed' ? resolve() : reject(new Error(status))))),
    );

    const byGuardian = expectOk(await guardianOccurrences.postponeOccurrence({ occurrenceId: occurrence.id, newTime: suggestions[1]!.at }));
    expect([byGuardian.postponeCount, byGuardian.childPostponeCount]).toEqual([1, 0]);
    await within(changed, WAIT_MS);
    const seen = expectOk(await phone.listOccurrences({ childIds: [luisa.id], from: today(), to: today() })).find((item) => item.id === occurrence.id);
    expect(new Date(seen!.scheduledAt).getTime()).toBe(new Date(suggestions[1]!.at).getTime());

    const byChild = expectOk(await phone.postponeOccurrence({ occurrenceId: occurrence.id, newTime: suggestions[0]!.at }));
    expect([byChild.postponeCount, byChild.childPostponeCount]).toEqual([2, 1]);
    // A double tap is the same postpone.
    expectOk(await phone.postponeOccurrence({ occurrenceId: occurrence.id, newTime: suggestions[0]!.at }));
    const again = await phone.postponeOccurrence({ occurrenceId: occurrence.id, newTime: suggestions[1]!.at });
    expect(again.ok ? null : again.error).toMatchObject({ kind: 'rule', code: 'postpone_limit_reached' });
  });

  it('a time that already passed is postpone_time_invalid', async () => {
    const occurrence = await todaysOccurrence('Regar a planta');
    const past = instantAt(today(), { hour: 0, minute: 0 }, timezone).toISOString();
    const result = await guardianOccurrences.postponeOccurrence({ occurrenceId: occurrence.id, newTime: past });
    expect(result.ok ? null : result.error).toMatchObject({ kind: 'rule', code: 'postpone_time_invalid' });
  });
});
