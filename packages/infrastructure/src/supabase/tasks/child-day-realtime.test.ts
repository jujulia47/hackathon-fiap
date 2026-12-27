// Integration test against the local Supabase: the child's phone hears its own day through Realtime
// (postgres_changes on occurrences and tasks), and another child hears nothing, even when asking for
// the first child's rows: the RLS decides what reaches each user, not the filter. Deletes are not
// listened to (B4-3): Realtime cannot check a deleted row, so another family's deletes would arrive.
import type { ChildDayChannelStatus, ChildDaySubscription, ChildMember } from '@hackathon/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signInAnonymously } from '@hackathon/infrastructure';
import { SupabaseDeviceRepository } from '../devices/supabase-device-repository';
import { SupabaseFamilyRepository } from '../family/supabase-family-repository';
import {
  admin,
  birthMonthYearsAgo,
  cleanup,
  expectOk,
  newPhoneClient,
  signedInClient,
  trackFamily,
  trackUser,
  warmUpRealtime,
} from '../test-support';
import { SupabaseOccurrenceRepository } from './supabase-occurrence-repository';
import { SupabaseTaskRepository } from './supabase-task-repository';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const WAIT_MS = 10_000;
// Right after npx supabase db reset the Realtime container is still starting: the first channels
// take longer to join.
const JOIN_MS = 30_000;
const TEST_MS = 90_000;
// After Luísa hears a change, how long João gets to (wrongly) hear it too.
const QUIET_MS = 2_000;

let tasks: SupabaseTaskRepository;
let guardian: SupabaseDeviceRepository;
let luisa: ChildMember;
let joao: ChildMember;
const subscriptions: ChildDaySubscription[] = [];

/** A phone paired with the child: an anonymous user that became the child. */
async function pairedPhone(childId: string) {
  const client = newPhoneClient();
  const { userId } = await signInAnonymously(client);
  trackUser(userId);
  const { code } = expectOk(await guardian.createPairingCode(childId));
  expectOk(await new SupabaseDeviceRepository(client).pairDevice({ code, platform: 'android' }));
  return new SupabaseOccurrenceRepository(client);
}

/** Subscribes and resolves once the channel is live; counts the changes heard. */
function listen(phone: SupabaseOccurrenceRepository, childId: string) {
  const heard = { count: 0, first: undefined as Promise<void> | undefined };
  let notify = () => {};
  heard.first = new Promise((resolve) => (notify = resolve));
  const live = new Promise<void>((resolve, reject) => {
    const subscription = phone.subscribeToChildDay(
      childId,
      () => {
        heard.count += 1;
        notify();
      },
      (status: ChildDayChannelStatus) => (status === 'subscribed' ? resolve() : reject(new Error(`channel ${status}`))),
    );
    subscriptions.push(subscription);
  });
  return { heard, live };
}

const within = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`nothing in ${ms}ms`)), ms))]);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeAll(async () => {
  const { client } = await signedInClient('realtime-guardian');
  const family = new SupabaseFamilyRepository(client);
  const context = expectOk(await family.createFamily({ familyName: 'Família Lima', displayName: 'Ana', avatarColor: 'teal' }));
  trackFamily(context.family.id);
  luisa = expectOk(await family.addChild({ displayName: 'Luísa', birthMonth: birthMonthYearsAgo(8), mode: 'child', avatarColor: 'forest' }));
  joao = expectOk(await family.addChild({ displayName: 'João', birthMonth: birthMonthYearsAgo(10), mode: 'child', avatarColor: 'gold' }));
  tasks = new SupabaseTaskRepository(client);
  guardian = new SupabaseDeviceRepository(client);
  let warmUps = 0;
  await warmUpRealtime(client, () =>
    // Luísa's: a late warm-up change could only add to what she hears, never to João's count.
    tasks.saveTask({ childId: luisa.id, title: `Aquecer ${++warmUps}`, icon: 'star', category: 'home', daysOfWeek: EVERY_DAY, timeOfDay: '23:00' }),
  );
}, 90_000);

afterAll(async () => {
  await Promise.all(subscriptions.map((subscription) => subscription.unsubscribe()));
  await cleanup();
});

describe('subscribeToChildDay', () => {
  it("Luísa hears a change to her own task; João hears nothing, even subscribed to Luísa's rows", async () => {
    const luisaPhone = await pairedPhone(luisa.id);
    const joaoPhone = await pairedPhone(joao.id);

    const luisaListens = listen(luisaPhone, luisa.id);
    const joaoOwn = listen(joaoPhone, joao.id);
    // The filter asks for Luísa's rows; the RLS still refuses them to João.
    const joaoPeeks = listen(joaoPhone, luisa.id);
    await within(Promise.all([luisaListens.live, joaoOwn.live, joaoPeeks.live]), JOIN_MS);

    expectOk(
      await tasks.saveTask({ childId: luisa.id, title: 'Regar as plantas', icon: 'plant', category: 'home', daysOfWeek: EVERY_DAY, timeOfDay: '23:57' }),
    );

    await within(luisaListens.heard.first!, WAIT_MS);
    expect(luisaListens.heard.count).toBeGreaterThan(0);
    await sleep(QUIET_MS);
    expect(joaoOwn.heard.count).toBe(0);
    expect(joaoPeeks.heard.count).toBe(0);
  }, TEST_MS);

  it('unsubscribe closes the channel and can be called twice', async () => {
    const phone = await pairedPhone(luisa.id);
    const { live, heard } = listen(phone, luisa.id);
    await within(live, JOIN_MS);
    const subscription = subscriptions.at(-1)!;
    await subscription.unsubscribe();
    await subscription.unsubscribe();

    expectOk(
      await tasks.saveTask({ childId: luisa.id, title: 'Guardar os brinquedos', icon: 'house', category: 'home', daysOfWeek: EVERY_DAY, timeOfDay: '23:56' }),
    );
    await sleep(QUIET_MS);
    expect(heard.count).toBe(0);
  }, TEST_MS);

  it("another family's deletes do not reach Luísa's phone; her own changes still do", async () => {
    // Another family with a child, a task and its occurrences, removed as a whole (the cascade deletes them).
    const other = await signedInClient('realtime-other');
    const otherFamily = new SupabaseFamilyRepository(other.client);
    const otherContext = expectOk(await otherFamily.createFamily({ familyName: 'Família Dias', displayName: 'Rui', avatarColor: 'teal' }));
    trackFamily(otherContext.family.id);
    const bia = expectOk(await otherFamily.addChild({ displayName: 'Bia', birthMonth: birthMonthYearsAgo(7), mode: 'child', avatarColor: 'gold' }));
    const otherTask = expectOk(
      await new SupabaseTaskRepository(other.client).saveTask({ childId: bia.id, title: 'Varrer', icon: 'broom', category: 'home', daysOfWeek: EVERY_DAY, timeOfDay: '23:55' }),
    );

    const phone = await pairedPhone(luisa.id);
    const { live, heard } = listen(phone, luisa.id);
    await within(live, JOIN_MS);

    expect((await admin.from('tasks').delete().eq('id', otherTask.id)).error).toBeNull();
    expect((await admin.from('families').delete().eq('id', otherContext.family.id)).error).toBeNull();
    await sleep(QUIET_MS);
    expect(heard.count).toBe(0);

    expectOk(
      await tasks.saveTask({ childId: luisa.id, title: 'Separar a roupa', icon: 'shirt', category: 'home', daysOfWeek: EVERY_DAY, timeOfDay: '23:54' }),
    );
    await within(heard.first!, WAIT_MS);
    expect(heard.count).toBeGreaterThan(0);
  }, TEST_MS);
});
