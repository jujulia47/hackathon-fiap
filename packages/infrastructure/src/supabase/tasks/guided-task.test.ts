// Integration test against the local Supabase: the child's actions on an occurrence (each a function
// in the database), the detail the guided task reads, and the Realtime of its help requests: the
// child hears the guardian attend it, another child hears nothing.
import type { ChildDaySubscription, ChildMember } from '@hackathon/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signInAnonymously } from '@hackathon/infrastructure';
import type { DatabaseClient } from '../client';
import { SupabaseDeviceRepository } from '../devices/supabase-device-repository';
import { SupabaseFamilyRepository } from '../family/supabase-family-repository';
import {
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
// Right after npx supabase db reset the Realtime container is still starting.
const JOIN_MS = 30_000;
const WAIT_MS = 10_000;
const QUIET_MS = 2_000;
const TEST_MS = 90_000;

let guardianClient: DatabaseClient;
let tasks: SupabaseTaskRepository;
let devices: SupabaseDeviceRepository;
let guardianOccurrences: SupabaseOccurrenceRepository;
let timezone: string;
let luisa: ChildMember;
let joao: ChildMember;
let taskCount = 0;
const subscriptions: ChildDaySubscription[] = [];

async function pairedPhone(childId: string) {
  const client = newPhoneClient();
  const { userId } = await signInAnonymously(client);
  trackUser(userId);
  const { code } = expectOk(await devices.createPairingCode(childId));
  expectOk(await new SupabaseDeviceRepository(client).pairDevice({ code, platform: 'android' }));
  return new SupabaseOccurrenceRepository(client);
}

/** Today's occurrence of a new task of Luísa's with 3 steps, a 2-minute timer and confirmation. */
async function todaysOccurrence() {
  taskCount += 1;
  const task = expectOk(
    await tasks.saveTask({
      childId: luisa.id,
      title: `Preparar a mochila ${taskCount}`,
      icon: 'backpack',
      category: 'school',
      daysOfWeek: EVERY_DAY,
      timeOfDay: '23:59',
      needsConfirmation: true,
      crystals: 15,
      timerMinutes: 2,
      steps: ['Separar os cadernos', 'Guardar o estojo', 'Fechar o zíper'],
    }),
  );
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
  const list = expectOk(await guardianOccurrences.listOccurrences({ childIds: [luisa.id], from: today, to: today }));
  const occurrence = list.find((item) => item.taskId === task.id);
  if (!occurrence) throw new Error("no occurrence today for the new task");
  return occurrence;
}

const within = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`nothing in ${ms}ms`)), ms))]);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function listen(phone: SupabaseOccurrenceRepository, occurrenceId: string) {
  const heard = { count: 0 };
  let notify = () => {};
  const first = new Promise<void>((resolve) => (notify = resolve));
  const live = new Promise<void>((resolve, reject) => {
    subscriptions.push(
      phone.subscribeToOccurrence(
        occurrenceId,
        () => {
          heard.count += 1;
          notify();
        },
        (status) => (status === 'subscribed' ? resolve() : reject(new Error(`channel ${status}`))),
      ),
    );
  });
  return { heard, first, live };
}

beforeAll(async () => {
  const { client } = await signedInClient('guided-guardian');
  guardianClient = client;
  const family = new SupabaseFamilyRepository(client);
  const context = expectOk(await family.createFamily({ familyName: 'Família Rocha', displayName: 'Ana', avatarColor: 'teal' }));
  trackFamily(context.family.id);
  timezone = context.family.timezone;
  luisa = expectOk(await family.addChild({ displayName: 'Luísa', birthMonth: birthMonthYearsAgo(8), mode: 'child', avatarColor: 'forest' }));
  joao = expectOk(await family.addChild({ displayName: 'João', birthMonth: birthMonthYearsAgo(10), mode: 'child', avatarColor: 'gold' }));
  tasks = new SupabaseTaskRepository(client);
  devices = new SupabaseDeviceRepository(client);
  guardianOccurrences = new SupabaseOccurrenceRepository(client);
  let warmUps = 0;
  await warmUpRealtime(client, () =>
    tasks.saveTask({ childId: joao.id, title: `Aquecer ${++warmUps}`, icon: 'star', category: 'home', daysOfWeek: EVERY_DAY, timeOfDay: '23:00' }),
  );
}, 90_000);

afterAll(async () => {
  await Promise.all(subscriptions.map((subscription) => subscription.unsubscribe()));
  await cleanup();
});

describe('the guided task', () => {
  it('reads the steps, the suggested time and the help requests, and goes through each action', async () => {
    const phone = await pairedPhone(luisa.id);
    const { id } = await todaysOccurrence();

    const detail = expectOk(await phone.getOccurrence(id));
    expect(detail).toMatchObject({
      status: 'todo',
      needsConfirmation: true,
      crystals: 15,
      completedStepPositions: [],
      helpRequests: [],
      task: {
        timerMinutes: 2,
        steps: [
          { position: 0, text: 'Separar os cadernos' },
          { position: 1, text: 'Guardar o estojo' },
          { position: 2, text: 'Fechar o zíper' },
        ],
      },
    });

    expect(expectOk(await phone.startOccurrence(id)).status).toBe('in_progress');
    expect(expectOk(await phone.markStep({ occurrenceId: id, position: 0, done: true })).completedStepPositions).toEqual([0]);
    expect(expectOk(await phone.markStep({ occurrenceId: id, position: 2, done: true })).completedStepPositions).toEqual([0, 2]);
    expect(expectOk(await phone.markStep({ occurrenceId: id, position: 2, done: false })).completedStepPositions).toEqual([0]);

    const help = expectOk(await phone.requestHelp({ occurrenceId: id, stepPosition: 1 }));
    expect(help).toMatchObject({ occurrenceId: id, stepPosition: 1, attendedAt: null });
    // Help is an event: the occurrence stays in progress.
    expect(expectOk(await phone.getOccurrence(id))).toMatchObject({ status: 'in_progress', helpRequests: [{ id: help.id }] });

    const paused = expectOk(await phone.pauseOccurrence(id));
    expect(paused.status).toBe('paused');
    expect(paused.completedStepPositions).toEqual([0]);
    expect(expectOk(await phone.resumeOccurrence(id)).status).toBe('in_progress');
    expect(expectOk(await phone.completeOccurrence(id)).status).toBe('awaiting_confirmation');
  });

  it('a step of another task, or an action out of order, is a rule error', async () => {
    const phone = await pairedPhone(luisa.id);
    const { id } = await todaysOccurrence();

    const early = await phone.completeOccurrence(id);
    expect(early).toEqual({ ok: false, error: { kind: 'rule', code: 'invalid_transition' } });
    expectOk(await phone.startOccurrence(id));
    const wrongStep = await phone.markStep({ occurrenceId: id, position: 9, done: true });
    expect(wrongStep).toEqual({ ok: false, error: { kind: 'rule', code: 'invalid_input' } });
    // Adjusting is only for an occurrence in review.
    expect(await phone.adjustOccurrence(id)).toEqual({ ok: false, error: { kind: 'rule', code: 'invalid_transition' } });
  });

  it("another child cannot read the occurrence or act on it", async () => {
    const joaoPhone = await pairedPhone(joao.id);
    const { id } = await todaysOccurrence();
    expect(await joaoPhone.getOccurrence(id)).toEqual({ ok: false, error: { kind: 'rule', code: 'not_found' } });
    const start = await joaoPhone.startOccurrence(id);
    expect(start.ok).toBe(false);
  });

  it(
    'Luísa hears the guardian attend her help request; João hears nothing, even listening to her occurrence',
    async () => {
      const luisaPhone = await pairedPhone(luisa.id);
      const joaoPhone = await pairedPhone(joao.id);
      const { id } = await todaysOccurrence();
      expectOk(await luisaPhone.startOccurrence(id));
      const help = expectOk(await luisaPhone.requestHelp({ occurrenceId: id, stepPosition: 0 }));

      const luisaListens = listen(luisaPhone, id);
      const joaoPeeks = listen(joaoPhone, id);
      await within(Promise.all([luisaListens.live, joaoPeeks.live]), JOIN_MS);

      const attended = await guardianClient.rpc('attend_help_request', { help_request_id: help.id });
      expect(attended.error).toBeNull();

      await within(luisaListens.first, WAIT_MS);
      const detail = expectOk(await luisaPhone.getOccurrence(id));
      expect(detail.helpRequests[0]?.attendedAt).not.toBeNull();
      await sleep(QUIET_MS);
      expect(joaoPeeks.heard.count).toBe(0);
    },
    TEST_MS,
  );
});
