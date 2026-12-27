// Integration test against the local Supabase: the guardians' confirmation queue (B4-1). The list
// with the mark approving gives, approving one and a batch (one already approved, with who and when),
// asking for a revision, and a child who cannot approve.
import type { ChildMember } from '@hackathon/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signInAnonymously } from '@hackathon/infrastructure';
import { SupabaseDeviceRepository } from '../devices/supabase-device-repository';
import { SupabaseFamilyRepository } from '../family/supabase-family-repository';
import { admin, birthMonthYearsAgo, cleanup, expectFail, expectOk, newPhoneClient, signedInClient, trackFamily, trackUser } from '../test-support';
import { SupabaseOccurrenceRepository } from './supabase-occurrence-repository';
import { SupabaseTaskRepository } from './supabase-task-repository';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

let tasks: SupabaseTaskRepository;
let guardian: SupabaseOccurrenceRepository;
let phone: SupabaseOccurrenceRepository;
let timezone: string;
let luisa: ChildMember;
let taskCount = 0;

/** Today's occurrence of a new task of Luísa's that needs confirmation, completed on her phone. */
async function completedToday({ help = false } = {}) {
  taskCount += 1;
  const task = expectOk(
    await tasks.saveTask({
      childId: luisa.id,
      title: `Guardar os brinquedos ${taskCount}`,
      icon: 'toys',
      category: 'home',
      daysOfWeek: EVERY_DAY,
      timeOfDay: '23:59',
      needsConfirmation: true,
      crystals: 10,
    }),
  );
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
  const occurrence = expectOk(await guardian.listOccurrences({ childIds: [luisa.id], from: today, to: today })).find(
    (item) => item.taskId === task.id,
  );
  if (!occurrence) throw new Error('no occurrence today for the new task');
  expectOk(await phone.startOccurrence(occurrence.id));
  if (help) expectOk(await phone.requestHelp({ occurrenceId: occurrence.id, stepPosition: null }));
  expectOk(await phone.completeOccurrence(occurrence.id));
  return occurrence.id;
}

beforeAll(async () => {
  const { client } = await signedInClient('confirmations-guardian');
  const family = new SupabaseFamilyRepository(client);
  const context = expectOk(await family.createFamily({ familyName: 'Família Prado', displayName: 'Ana', avatarColor: 'teal' }));
  trackFamily(context.family.id);
  timezone = context.family.timezone;
  luisa = expectOk(await family.addChild({ displayName: 'Luísa', birthMonth: birthMonthYearsAgo(8), mode: 'child', avatarColor: 'forest' }));
  tasks = new SupabaseTaskRepository(client);
  guardian = new SupabaseOccurrenceRepository(client);

  const phoneClient = newPhoneClient();
  const { userId } = await signInAnonymously(phoneClient);
  trackUser(userId);
  const devices = new SupabaseDeviceRepository(client);
  const { code } = expectOk(await devices.createPairingCode(luisa.id));
  expectOk(await new SupabaseDeviceRepository(phoneClient).pairDevice({ code, platform: 'android' }));
  phone = new SupabaseOccurrenceRepository(phoneClient);
}, 60_000);

afterAll(cleanup);

describe('the confirmation queue', () => {
  it('lists what awaits confirmation, oldest first, with the task and the mark approving gives', async () => {
    const alone = await completedToday();
    const helped = await completedToday({ help: true });
    const queue = expectOk(await guardian.listAwaitingConfirmation());
    const mine = queue.filter((item) => [alone, helped].includes(item.id));
    expect(mine.map((item) => [item.id, item.expectedMark])).toEqual([
      [alone, 'independent'],
      [helped, 'helped'],
    ]);
    expect(mine[0]).toMatchObject({
      status: 'awaiting_confirmation',
      childId: luisa.id,
      crystals: 10,
      task: { title: expect.stringMatching(/^Guardar os brinquedos/), category: 'home' },
    });
    expect(Date.parse(mine[0]?.awaitingConfirmationSince ?? '')).not.toBeNaN();

    // The mark the database stores on approval (occurrence_mark_for) is the one the queue showed.
    for (const item of mine) {
      expect(expectOk(await guardian.approveOccurrence(item.id)).mark).toBe(item.expectedMark);
    }
  });

  it('approves one, then a batch where one was already approved: who and when come back', async () => {
    const one = await completedToday();
    const two = await completedToday();
    expect(expectOk(await guardian.approveOccurrence(one)).status).toBe('done');

    const items = expectOk(await guardian.approveOccurrences([two, one]));
    expect(items[0]).toEqual({ occurrenceId: two, result: 'approved' });
    expect(items[1]).toMatchObject({ occurrenceId: one, result: 'already_approved', detail: { approvedByName: 'Ana' } });

    const left = expectOk(await guardian.listAwaitingConfirmation()).map((item) => item.id);
    expect(left).not.toContain(one);
    expect(left).not.toContain(two);
  });

  it('asks for a revision with the note: "Vamos ajustar?" on the phone', async () => {
    const id = await completedToday();
    const revised = expectOk(await guardian.requestRevision({ occurrenceId: id, note: 'Faltou guardar o carrinho.' }));
    expect(revised).toMatchObject({ status: 'in_review', revisionNote: 'Faltou guardar o carrinho.' });
    expect(expectOk(await phone.getOccurrence(id))).toMatchObject({ status: 'in_review', revisionNote: 'Faltou guardar o carrinho.' });
  });

  it('a child cannot approve, alone or in batch', async () => {
    const id = await completedToday();
    expect(expectFail(await phone.approveOccurrence(id))).toMatchObject({ kind: 'rule', code: 'not_allowed_for_actor' });
    expect(expectFail(await phone.approveOccurrences([id]))).toMatchObject({ kind: 'rule', code: 'not_allowed_for_actor' });
  });
});

describe('correcting an approval (B4-3)', () => {
  it('previews, corrects with the note, and the phone gets it back as "Vamos ajustar?"', async () => {
    const id = await completedToday();
    expectOk(await guardian.approveOccurrence(id));
    const preview = expectOk(await guardian.getCorrectionPreview(id));
    expect(preview.credit).toBe(10);
    expect(preview.balance).toBeGreaterThanOrEqual(10);

    const outcome = expectOk(await guardian.correctOccurrence({ occurrenceId: id, note: 'Faltou o estojo.' }));
    expect(outcome).toMatchObject({ reversed: 10, absorbed: 0, occurrence: { status: 'in_review', revisionNote: 'Faltou o estojo.', correctionCount: 1 } });
    expect(expectOk(await phone.getOccurrence(id))).toMatchObject({ status: 'in_review', revisionNote: 'Faltou o estojo.' });
    expect(expectOk(await guardian.getCorrectionPreview(id)).credit).toBe(0);

    // Corrected again by the same guardian (another tab): already_corrected, with the first note.
    expect(expectFail(await guardian.correctOccurrence({ occurrenceId: id, note: 'De novo' }))).toMatchObject({
      kind: 'rule',
      code: 'already_corrected',
      detail: { correctedByName: 'Ana', note: 'Faltou o estojo.' },
    });
  });

  it('out of the window: correction_window_closed', async () => {
    const id = await completedToday();
    expectOk(await guardian.approveOccurrence(id));
    const longAgo = new Date(Date.now() - 25 * 3_600_000).toISOString();
    expect((await admin.from('occurrences').update({ approved_at: longAgo, done_at: longAgo }).eq('id', id)).error).toBeNull();
    expect(expectFail(await guardian.correctOccurrence({ occurrenceId: id, note: 'Tarde' }))).toMatchObject({
      kind: 'rule',
      code: 'correction_window_closed',
    });
  });
});

