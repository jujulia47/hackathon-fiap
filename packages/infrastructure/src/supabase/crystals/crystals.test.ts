// Integration test against the local Supabase: the crystals (B4-7) through the repository, as the
// phone and the web read them. The summary and the statement page by page; a sibling reads nothing
// (not_found); the child's phone hears a new entry through Realtime, a sibling's phone does not.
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
import { SupabaseCrystalRepository } from './supabase-crystal-repository';

const JOIN_MS = 30_000;
const WAIT_MS = 10_000;
const QUIET_MS = 2_000;
const TEST_MS = 90_000;

let familyId: string;
let guardian: SupabaseCrystalRepository;
let devices: SupabaseDeviceRepository;
let luisa: ChildMember;
let joao: ChildMember;
let entries = 0;
const subscriptions: ChildDaySubscription[] = [];

async function pairedPhone(childId: string) {
  const client = newPhoneClient();
  const { userId } = await signInAnonymously(client);
  trackUser(userId);
  const { code } = expectOk(await devices.createPairingCode(childId));
  expectOk(await new SupabaseDeviceRepository(client).pairDevice({ code, platform: 'android' }));
  return new SupabaseCrystalRepository(client);
}

/** A family adjustment (the only kind with no occurrence behind it): enough to fill a statement. */
async function addEntry(childId: string, amount: number) {
  entries += 1;
  const { error } = await admin.from('ledger_entries').insert({
    family_id: familyId,
    child_id: childId,
    amount,
    kind: 'family_adjustment',
    reason: `Ajuste ${entries}`,
    idempotency_key: `crystals-test-${Date.now()}-${entries}`,
  });
  expect(error).toBeNull();
}

const within = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`nothing in ${ms}ms`)), ms))]);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function listen(phone: SupabaseCrystalRepository, childId: string) {
  let heard = 0;
  let notify = () => {};
  const first = new Promise<void>((resolve) => (notify = resolve));
  const live = new Promise<void>((resolve, reject) => {
    subscriptions.push(
      phone.subscribeToCrystals(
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
  const { client } = await signedInClient('crystals-guardian');
  const family = new SupabaseFamilyRepository(client);
  const context = expectOk(await family.createFamily({ familyName: 'Família Rocha', displayName: 'Ana', avatarColor: 'teal' }));
  familyId = context.family.id;
  trackFamily(familyId);
  luisa = expectOk(await family.addChild({ displayName: 'Luísa', birthMonth: birthMonthYearsAgo(8), mode: 'child', avatarColor: 'forest' }));
  joao = expectOk(await family.addChild({ displayName: 'João', birthMonth: birthMonthYearsAgo(10), mode: 'child', avatarColor: 'gold' }));
  guardian = new SupabaseCrystalRepository(client);
  devices = new SupabaseDeviceRepository(client);
  const tasks = new SupabaseTaskRepository(client);
  let warmUps = 0;
  await warmUpRealtime(client, () =>
    tasks.saveTask({ childId: luisa.id, title: `Aquecer ${++warmUps}`, icon: 'star', category: 'home', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], timeOfDay: '23:00' }),
  );
  await addEntry(luisa.id, 1);
}, 90_000);

afterAll(async () => {
  await Promise.all(subscriptions.map((subscription) => subscription.unsubscribe()));
  await cleanup();
});

describe('SupabaseCrystalRepository', () => {
  it('the summary and the statement, page by page, newest first; the guardian reads the family\'s children', async () => {
    for (const amount of [2, 3, 4]) await addEntry(luisa.id, amount);
    const summary = expectOk(await guardian.getCrystalSummary(luisa.id));
    expect(summary.onTheWay).toBe(0);
    expect(summary.balance).toBeGreaterThanOrEqual(9);

    const first = expectOk(await guardian.listCrystalStatement({ childId: luisa.id, limit: 2 }));
    expect(first.entries.map((entry) => entry.amount)).toEqual([4, 3]);
    expect(first.entries[0]).toMatchObject({ kind: 'family_adjustment', author: { kind: 'system', name: null }, linkedId: null });
    expect(first.next).toEqual({ createdAt: first.entries[1]!.createdAt, id: first.entries[1]!.id });
    const second = expectOk(await guardian.listCrystalStatement({ childId: luisa.id, limit: 2, before: first.next }));
    expect(second.entries[0]!.amount).toBe(2);

    const empty = expectOk(await guardian.listCrystalStatement({ childId: joao.id }));
    expect(empty).toEqual({ entries: [], next: null });
  });

  it("Luísa's phone hears her new entry; João's phone, even asking for her rows, hears nothing and reads not_found", async () => {
    const luisaPhone = await pairedPhone(luisa.id);
    const joaoPhone = await pairedPhone(joao.id);
    expect(expectFail(await joaoPhone.getCrystalSummary(luisa.id)).kind).toBe('rule');
    expect(expectOk(await luisaPhone.getCrystalSummary(luisa.id)).balance).toBeGreaterThan(0);

    const luisaListens = listen(luisaPhone, luisa.id);
    const joaoPeeks = listen(joaoPhone, luisa.id);
    await within(Promise.all([luisaListens.live, joaoPeeks.live]), JOIN_MS);

    await addEntry(luisa.id, 5);
    await within(luisaListens.first, WAIT_MS);
    await sleep(QUIET_MS);
    expect(joaoPeeks.count()).toBe(0);
  }, TEST_MS);
});
