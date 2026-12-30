// Integration test against the local Supabase (B4-2): the guardians' family channel and the alerts
// center. Ana's web hears her family's changes by table (a help request, a completion, a phone
// pairing, a change the system made); a guardian of another family hears none of them, even when
// asking for Ana's family. The devices' payload has no auth_user_id (the column is not granted).
// The alerts repository lists the open help requests and the system's notices, marks them read and
// attends a request; the child's phone may not read the notices.
import type { ChildDaySubscription, ChildMember, FamilyLiveSource } from '@hackathon/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signInAnonymously } from '@hackathon/infrastructure';
import type { DatabaseClient } from '../client';
import { SupabaseDeviceRepository } from '../devices/supabase-device-repository';
import { SupabaseFamilyLiveRepository } from '../family/supabase-family-live-repository';
import { SupabaseFamilyRepository } from '../family/supabase-family-repository';
import { SupabaseOccurrenceRepository } from '../tasks/supabase-occurrence-repository';
import { SupabaseTaskRepository } from '../tasks/supabase-task-repository';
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
import { SupabaseAlertRepository } from './supabase-alert-repository';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const WAIT_MS = 10_000;
const JOIN_MS = 30_000;
const TEST_MS = 90_000;
const QUIET_MS = 2_000;

let anaClient: DatabaseClient;
let familyId: string;
let timezone: string;
let luisa: ChildMember;
let tasks: SupabaseTaskRepository;
let guardian: SupabaseOccurrenceRepository;
let alerts: SupabaseAlertRepository;
let devices: SupabaseDeviceRepository;
let phone: SupabaseOccurrenceRepository;
let phoneAlerts: SupabaseAlertRepository;
let otherLive: SupabaseFamilyLiveRepository;
let taskCount = 0;
const subscriptions: ChildDaySubscription[] = [];

const within = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`nothing in ${ms}ms`)), ms))]);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Subscribes to a family; resolves once live. waitFor(source) resolves at the first change of that table. */
function listen(live: SupabaseFamilyLiveRepository, id: string) {
  const heard: FamilyLiveSource[] = [];
  const waiters: { source: FamilyLiveSource; resolve: () => void }[] = [];
  const joined = new Promise<void>((resolve, reject) => {
    subscriptions.push(
      live.subscribeToFamily(
        id,
        (source) => {
          heard.push(source);
          for (const waiter of waiters.filter((entry) => entry.source === source)) waiter.resolve();
        },
        (status) => (status === 'subscribed' ? resolve() : reject(new Error(`channel ${status}`))),
      ),
    );
  });
  const waitFor = (source: FamilyLiveSource) =>
    heard.includes(source) ? Promise.resolve() : new Promise<void>((resolve) => waiters.push({ source, resolve }));
  return { heard, joined, waitFor };
}

async function pairedPhone(childId: string): Promise<DatabaseClient> {
  const client = newPhoneClient();
  const { userId } = await signInAnonymously(client);
  trackUser(userId);
  const { code } = expectOk(await devices.createPairingCode(childId));
  expectOk(await new SupabaseDeviceRepository(client).pairDevice({ code, platform: 'android' }));
  return client;
}

/** Today's occurrence of a new task of Luísa's, needing confirmation. */
async function todayOccurrence(): Promise<{ id: string; title: string }> {
  taskCount += 1;
  const title = `Arrumar a mochila ${taskCount}`;
  const task = expectOk(
    await tasks.saveTask({ childId: luisa.id, title, icon: 'backpack', category: 'school', daysOfWeek: EVERY_DAY, timeOfDay: '23:59', needsConfirmation: true }),
  );
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
  const occurrence = expectOk(await guardian.listOccurrences({ childIds: [luisa.id], from: today, to: today })).find(
    (item) => item.taskId === task.id,
  );
  if (!occurrence) throw new Error('no occurrence today for the new task');
  return { id: occurrence.id, title };
}

beforeAll(async () => {
  const signedIn = await signedInClient('alerts-guardian');
  anaClient = signedIn.client;
  const family = new SupabaseFamilyRepository(anaClient);
  const context = expectOk(await family.createFamily({ familyName: 'Família Rocha', displayName: 'Ana', avatarColor: 'teal' }));
  trackFamily(context.family.id);
  familyId = context.family.id;
  timezone = context.family.timezone;
  luisa = expectOk(await family.addChild({ displayName: 'Luísa', birthMonth: birthMonthYearsAgo(8), mode: 'child', avatarColor: 'forest' }));
  tasks = new SupabaseTaskRepository(anaClient);
  guardian = new SupabaseOccurrenceRepository(anaClient);
  alerts = new SupabaseAlertRepository(anaClient);
  devices = new SupabaseDeviceRepository(anaClient);

  const phoneClient = await pairedPhone(luisa.id);
  phone = new SupabaseOccurrenceRepository(phoneClient);
  phoneAlerts = new SupabaseAlertRepository(phoneClient);

  const other = await signedInClient('alerts-other');
  const otherContext = expectOk(
    await new SupabaseFamilyRepository(other.client).createFamily({ familyName: 'Família Souza', displayName: 'Bruno', avatarColor: 'gold' }),
  );
  trackFamily(otherContext.family.id);
  otherLive = new SupabaseFamilyLiveRepository(other.client);

  let warmUps = 0;
  await warmUpRealtime(anaClient, () =>
    tasks.saveTask({ childId: luisa.id, title: `Aquecer ${++warmUps}`, icon: 'star', category: 'home', daysOfWeek: EVERY_DAY, timeOfDay: '23:00' }),
  );
}, 120_000);

afterAll(async () => {
  await Promise.all(subscriptions.map((subscription) => subscription.unsubscribe()));
  await cleanup();
});

describe('subscribeToFamily', () => {
  it('Ana hears help requests, occurrences and the system’s changes; another family hears nothing', async () => {
    const ana = listen(new SupabaseFamilyLiveRepository(anaClient), familyId);
    const peek = listen(otherLive, familyId);
    await within(Promise.all([ana.joined, peek.joined]), JOIN_MS);

    const occurrence = await todayOccurrence();
    expectOk(await phone.startOccurrence(occurrence.id));
    expectOk(await phone.requestHelp({ occurrenceId: occurrence.id, stepPosition: null }));
    expectOk(await phone.completeOccurrence(occurrence.id));
    await within(Promise.all([ana.waitFor('tasks'), ana.waitFor('occurrences'), ana.waitFor('help_requests')]), WAIT_MS);

    // The system approves what waited 24h: an audit entry with no actor.
    const since = new Date(Date.now() - 25 * 3_600_000).toISOString();
    expect((await admin.from('occurrences').update({ awaiting_confirmation_since: since }).eq('id', occurrence.id)).error).toBeNull();
    expect((await admin.rpc('run_family_jobs', { family_id: familyId, as_of: new Date().toISOString() })).error).toBeNull();
    await within(ana.waitFor('audit_log'), WAIT_MS);

    await sleep(QUIET_MS);
    expect(peek.heard).toEqual([]);
  }, TEST_MS);

  it('a new phone is heard on devices, and the payload has no auth_user_id', async () => {
    const ana = listen(new SupabaseFamilyLiveRepository(anaClient), familyId);
    const payloads: Record<string, unknown>[] = [];
    const raw = anaClient
      .channel(`devices-payload:${familyId}`)
      // Deletes are left out (other test files remove their families meanwhile, and a delete carries no row).
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'devices' }, (change) => {
        payloads.push(change.new as Record<string, unknown>);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'devices' }, (change) => {
        payloads.push(change.new as Record<string, unknown>);
      });
    await within(
      Promise.all([
        ana.joined,
        new Promise<void>((resolve) => raw.subscribe((status) => status === 'SUBSCRIBED' && resolve())),
      ]),
      JOIN_MS,
    );
    try {
      const newPhone = await pairedPhone(luisa.id);
      phone = new SupabaseOccurrenceRepository(newPhone);
      phoneAlerts = new SupabaseAlertRepository(newPhone);
      await within(ana.waitFor('devices'), WAIT_MS);
      for (let waited = 0; waited < WAIT_MS && payloads.length === 0; waited += 100) await sleep(100);
      expect(payloads.length).toBeGreaterThan(0);
      for (const payload of payloads) {
        expect(payload).toHaveProperty('child_id', luisa.id);
        expect(payload).not.toHaveProperty('auth_user_id');
      }
    } finally {
      await anaClient.removeChannel(raw);
    }
  }, TEST_MS);
});

describe('SupabaseAlertRepository', () => {
  it('lists the open help request with the child and the task, and attending it closes it', async () => {
    const occurrence = await todayOccurrence();
    expectOk(await phone.startOccurrence(occurrence.id));
    const help = expectOk(await phone.requestHelp({ occurrenceId: occurrence.id, stepPosition: null }));

    const open = expectOk(await alerts.listOpenHelpRequests());
    expect(open.find((item) => item.id === help.id)).toEqual({
      id: help.id,
      occurrenceId: occurrence.id,
      childId: luisa.id,
      task: { title: occurrence.title, icon: 'backpack', category: 'school' },
      stepPosition: null,
      createdAt: help.createdAt,
    });

    expectOk(await alerts.attendHelpRequest(help.id));
    expectOk(await alerts.attendHelpRequest(help.id));
    expect(expectOk(await alerts.listOpenHelpRequests()).map((item) => item.id)).not.toContain(help.id);
    expect(expectOk(await phone.getOccurrence(occurrence.id)).helpRequests[0]?.attendedAt).not.toBeNull();
  });

  it('lists the system’s notices with the task, marks them read once, and says where an item went', async () => {
    const occurrence = await todayOccurrence();
    expectOk(await phone.startOccurrence(occurrence.id));
    expectOk(await phone.completeOccurrence(occurrence.id));
    const since = new Date(Date.now() - 25 * 3_600_000).toISOString();
    expect((await admin.from('occurrences').update({ awaiting_confirmation_since: since }).eq('id', occurrence.id)).error).toBeNull();
    expect((await admin.rpc('run_family_jobs', { family_id: familyId, as_of: new Date().toISOString() })).error).toBeNull();

    const notice = expectOk(await alerts.listSystemNotices()).find((entry) => entry.entityId === occurrence.id);
    expect(notice).toMatchObject({ action: 'approve', entity: 'occurrence', childId: luisa.id, read: false });
    expect(notice?.task?.title).toBe(occurrence.title);
    expect(notice).toMatchObject({ details: { skillName: null, level: null, badge: null }, pending: false });
    // B5-1: the approval earned Começo da jornada, said with its badge.
    expect(expectOk(await alerts.listSystemNotices())).toContainEqual(
      expect.objectContaining({ action: 'award_badge', entity: 'badge', childId: luisa.id, details: { skillName: null, level: null, badge: 'first_task' } }),
    );

    expect(expectOk(await alerts.markNoticesRead([notice!.id]))).toBe(1);
    expect(expectOk(await alerts.markNoticesRead([notice!.id]))).toBe(0);
    expect(expectOk(await alerts.listSystemNotices()).find((entry) => entry.id === notice!.id)?.read).toBe(true);

    expect(expectOk(await guardian.listConfirmationOutcomes([occurrence.id, crypto.randomUUID()]))).toEqual([
      { occurrenceId: occurrence.id, status: 'done', approvedBy: null },
    ]);
    expect(expectOk(await guardian.listConfirmationOutcomes([]))).toEqual([]);
  });

  it('B5-1: answering a release suggestion that does not wait is a rule error, said as such', async () => {
    const occurrence = await todayOccurrence();
    const taskId = (await admin.from('occurrences').select('task_id').eq('id', occurrence.id).single()).data!.task_id as string;
    expect(expectFail(await alerts.declineConfirmationRelease(taskId))).toMatchObject({ kind: 'rule', code: 'invalid_transition' });
    expect(expectFail(await alerts.acceptConfirmationRelease(taskId))).toMatchObject({ kind: 'rule', code: 'invalid_transition' });
    expect(expectFail(await phoneAlerts.declineConfirmationRelease(taskId))).toMatchObject({ kind: 'rule', code: 'not_allowed_for_actor' });
  });

  it('the child’s phone may not list or mark the notices', async () => {
    expect(expectFail(await phoneAlerts.listSystemNotices())).toMatchObject({ kind: 'rule', code: 'not_allowed_for_actor' });
    expect(expectFail(await phoneAlerts.markNoticesRead([]))).toMatchObject({ kind: 'rule', code: 'not_allowed_for_actor' });
  });
});
