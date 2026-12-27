// Integration tests for the guardian actions (approve, request revision, correct, cancel), the
// automatic approval, alerts and badges. They run against the local Supabase.
import { RULE_ERROR_CODES, addDays } from '@hackathon/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  act,
  balanceOf,
  call,
  createTimezoneFamily,
  expectRuleError,
  hoursAgo,
  ledgerOf,
  levelOf,
  occurrenceFixtures,
  today,
  type Occurrence,
} from './occurrence-fixtures';
import {
  PERMISSION_DENIED,
  admin,
  cleanup,
  createChild,
  createGuardian,
  insertRow,
  runId,
  signIn,
  type TestProfile,
} from './support';

interface Family {
  familyId: string;
  ana: TestProfile;
  bruno: TestProfile;
  marina: TestProfile;
  joao: TestProfile;
  pedro: TestProfile;
  bia: TestProfile;
  lia: TestProfile;
}

let family: Family;
let other: { familyId: string; guardian: TestProfile; child: TestProfile };
/** What correct_occurrence returns. */
interface Correction {
  occurrence: Occurrence & { correction_count: number; revision_count: number };
  reversed: number;
  absorbed: number;
}

const clients = {} as Record<'ana' | 'bruno' | 'marina' | 'joao' | 'pedro' | 'bia' | 'lia', SupabaseClient>;
const names = new Map<string, string>();

const { createSkill, createTask, createOccurrence } = occurrenceFixtures(() => ({
  familyId: family.familyId,
  guardianProfileId: family.ana.profileId,
  defaultChildId: family.lia.profileId,
}));
const otherFixtures = occurrenceFixtures(() => ({
  familyId: other.familyId,
  guardianProfileId: other.guardian.profileId,
  defaultChildId: other.child.profileId,
}));

/** A task and an occurrence of it, both for the child, with the same options. */
async function occurrenceFor(
  child: TestProfile,
  options: { needsConfirmation?: boolean; crystals?: number; steps?: number; skillId?: string } = {},
): Promise<string> {
  const taskId = await createTask({
    childId: child.profileId,
    needsConfirmation: options.needsConfirmation,
    crystals: options.crystals,
    steps: options.steps,
    skills: options.skillId ? [{ skillId: options.skillId, primary: true }] : [],
  });
  return createOccurrence(taskId, {
    childId: child.profileId,
    needsConfirmation: options.needsConfirmation,
    crystals: options.crystals,
  });
}

/** start → complete by the child. Returns the occurrence after complete. */
async function startAndComplete(client: SupabaseClient, occurrenceId: string): Promise<Occurrence> {
  await act(client, 'start_occurrence', { occurrence_id: occurrenceId });
  return act(client, 'complete_occurrence', { occurrence_id: occurrenceId });
}

async function badgesOf(childId: string) {
  const { data, error } = await admin.from('badges').select('type, skill_id').eq('child_id', childId);
  if (error) throw error;
  return data;
}

async function alertsOf(occurrenceId: string) {
  const { data, error } = await clients.ana
    .from('alerts')
    .select('id, kind, delivery, child_id, payload, read_by')
    .eq('occurrence_id', occurrenceId)
    .order('created_at');
  expect(error).toBeNull();
  return data ?? [];
}

beforeAll(async () => {
  const familyId = await createTimezoneFamily(`Guardian family ${runId}`);
  family = {
    familyId,
    ana: await createGuardian(familyId, 'ga-ana'),
    bruno: await createGuardian(familyId, 'ga-bruno'),
    marina: await createChild(familyId, 'ga-marina'),
    joao: await createChild(familyId, 'ga-joao'),
    pedro: await createChild(familyId, 'ga-pedro'),
    bia: await createChild(familyId, 'ga-bia'),
    lia: await createChild(familyId, 'ga-lia'),
  };
  const otherFamilyId = await createTimezoneFamily(`Guardian other family ${runId}`);
  other = {
    familyId: otherFamilyId,
    guardian: await createGuardian(otherFamilyId, 'ga-other'),
    child: await createChild(otherFamilyId, 'ga-other'),
  };

  const people = ['ana', 'bruno', 'marina', 'joao', 'pedro', 'bia', 'lia'] as const;
  await Promise.all(
    people.map(async (person) => {
      clients[person] = await signIn(family[person].email);
    }),
  );
  const { data, error } = await admin.from('profiles').select('id, display_name').eq('family_id', familyId);
  if (error) throw error;
  for (const profile of data) names.set(profile.id, profile.display_name);
});

afterAll(cleanup);

describe('rule error codes', () => {
  it('the database list matches RULE_ERROR_CODES in the core', async () => {
    expect(await act<string[]>(clients.ana, 'rule_error_codes')).toEqual([...RULE_ERROR_CODES]);
  });
});

describe('happy path (Marina)', () => {
  it('complete with confirmation → approve gives the credit, the footprint and first_task', async () => {
    const skill = await createSkill('Marina skill');
    const occurrenceId = await occurrenceFor(family.marina, { needsConfirmation: true, crystals: 20, skillId: skill });
    expect((await startAndComplete(clients.marina, occurrenceId)).status).toBe('awaiting_confirmation');

    const approved = await act(clients.ana, 'approve_occurrence', { occurrence_id: occurrenceId });
    expect(approved.status).toBe('done');
    expect(approved.mark).toBe('independent');
    expect(approved.approved_by).toBe(family.ana.profileId);
    expect(approved.approved_at).not.toBeNull();

    expect(await ledgerOf(occurrenceId)).toEqual([{ amount: 20, kind: 'credit', occurrence_cycle: 0 }]);
    const footprints = await admin
      .from('footprints')
      .select('skill_id, weight, removed_at')
      .eq('occurrence_id', occurrenceId);
    expect(footprints.data).toEqual([{ skill_id: skill, weight: 1, removed_at: null }]);
    expect(await badgesOf(family.marina.profileId)).toContainEqual({ type: 'first_task', skill_id: null });

    const audit = await clients.ana
      .from('audit_log')
      .select('actor_id, before, after')
      .eq('entity_id', occurrenceId)
      .eq('action', 'approve')
      .single();
    expect(audit.data?.actor_id).toBe(family.ana.profileId);
    expect(audit.data?.before.status).toBe('awaiting_confirmation');
    expect(audit.data?.after.status).toBe('done');
  });
});

describe('exception 1 (João): help, revision, approval', () => {
  it('ends with the full credit, the helped mark, did_not_give_up and the help alert', async () => {
    const occurrenceId = await occurrenceFor(family.joao, { needsConfirmation: true, crystals: 10, steps: 1 });
    const joao = clients.joao;
    await act(joao, 'start_occurrence', { occurrence_id: occurrenceId });
    const help = await act<{ id: string }>(joao, 'request_help', { occurrence_id: occurrenceId, step_position: 0 });

    const helpAlert = (await alertsOf(occurrenceId)).find((alert) => alert.kind === 'help_requested');
    expect(helpAlert).toMatchObject({
      delivery: 'now',
      child_id: family.joao.profileId,
      payload: { help_request_id: help.id, step_position: 0 },
    });

    expect((await act(joao, 'complete_occurrence', { occurrence_id: occurrenceId })).status).toBe(
      'awaiting_confirmation',
    );
    const inReview = await act(clients.ana, 'request_revision', {
      occurrence_id: occurrenceId,
      note: '  Faltou guardar o estojo  ',
    });
    expect(inReview).toMatchObject({
      status: 'in_review',
      revision_count: 1,
      revision_note: 'Faltou guardar o estojo',
      review_started_on: today,
      awaiting_confirmation_since: null,
    });

    expect((await act(joao, 'adjust_occurrence', { occurrence_id: occurrenceId })).status).toBe('in_progress');
    expect((await act(joao, 'complete_occurrence', { occurrence_id: occurrenceId })).status).toBe(
      'awaiting_confirmation',
    );
    const approved = await act(clients.ana, 'approve_occurrence', { occurrence_id: occurrenceId });
    expect(approved.status).toBe('done');
    expect(approved.mark).toBe('helped');

    expect(await ledgerOf(occurrenceId)).toEqual([{ amount: 10, kind: 'credit', occurrence_cycle: 0 }]);
    expect(await badgesOf(family.joao.profileId)).toContainEqual({ type: 'did_not_give_up', skill_id: null });
  });

  it('the revision note is required and has at most 280 characters', async () => {
    const occurrenceId = await occurrenceFor(family.joao, { needsConfirmation: true });
    await startAndComplete(clients.joao, occurrenceId);
    for (const note of ['   ', 'a'.repeat(281)]) {
      const { error } = await call(clients.ana, 'request_revision', { occurrence_id: occurrenceId, note });
      expectRuleError(error, 'invalid_input');
    }
    await act(clients.ana, 'request_revision', { occurrence_id: occurrenceId, note: 'a'.repeat(280) });
  });
});

describe('exception 2 (Pedro): parallel approval, correction with a spent credit, redo', () => {
  it('runs the whole scenario', async () => {
    const skill = await createSkill('Pedro skill');
    const pedroId = family.pedro.profileId;
    const occurrenceId = await occurrenceFor(family.pedro, { needsConfirmation: true, crystals: 25, skillId: skill });
    await startAndComplete(clients.pedro, occurrenceId);

    // Two guardians approve at the same time.
    const results = await Promise.all([
      call(clients.ana, 'approve_occurrence', { occurrence_id: occurrenceId }),
      call(clients.bruno, 'approve_occurrence', { occurrence_id: occurrenceId }),
    ]);
    const winner = results.find((result) => !result.error);
    const loser = results.find((result) => result.error);
    expect(winner).toBeDefined();
    expectRuleError(loser?.error ?? null, 'already_approved');
    const detail = JSON.parse(loser?.error?.details ?? '{}');
    expect(detail.approved_by).toBe(winner?.data.approved_by);
    expect(detail.approved_by_name).toBe(names.get(winner?.data.approved_by as string));
    expect(new Date(detail.approved_at).getTime()).toBe(new Date(winner?.data.approved_at as string).getTime());
    expect(await ledgerOf(occurrenceId)).toEqual([{ amount: 25, kind: 'credit', occurrence_cycle: 0 }]);

    // Pedro spends 15 in the store (simulated; the store comes in its own block).
    await insertRow('ledger_entries', {
      family_id: family.familyId,
      child_id: pedroId,
      amount: -15,
      kind: 'redemption',
      idempotency_key: `redemption-${occurrenceId}`,
    });
    expect(await balanceOf(pedroId)).toBe(10);

    // Correction within 24h.
    // What the dialog says before: 25 to reverse, 10 left in the balance.
    expect(await act<{ credit: number; balance: number }[]>(clients.ana, 'correction_preview', { occurrence_id: occurrenceId })).toEqual([
      { credit: 25, balance: 10 },
    ]);
    const result = await act<Correction>(clients.ana, 'correct_occurrence', {
      occurrence_id: occurrenceId,
      reason: 'Mochila sem o caderno',
    });
    expect(result).toMatchObject({ reversed: 25, absorbed: 15 });
    const corrected = result.occurrence;
    expect(corrected).toMatchObject({
      status: 'in_review',
      correction_count: 1,
      revision_count: 1,
      mark: null,
      done_at: null,
      approved_by: null,
      approved_at: null,
      review_started_on: today,
      revision_note: 'Mochila sem o caderno',
    });
    const active = await admin
      .from('footprints')
      .select('id')
      .eq('occurrence_id', occurrenceId)
      .is('removed_at', null);
    expect(active.data).toEqual([]);

    const ledger = await admin
      .from('ledger_entries')
      .select('id, amount, kind, reverses_id, reason')
      .eq('occurrence_id', occurrenceId)
      .order('created_at');
    const credit = ledger.data?.find((entry) => entry.kind === 'credit');
    expect(ledger.data?.map((entry) => [entry.kind, entry.amount])).toEqual(
      expect.arrayContaining([
        ['credit', 25],
        ['family_adjustment', 15],
        ['reversal', -25],
      ]),
    );
    expect(ledger.data?.find((entry) => entry.kind === 'reversal')?.reverses_id).toBe(credit?.id);
    expect(ledger.data?.find((entry) => entry.kind === 'family_adjustment')?.reason).toBe(
      'ajuste absorvido pela família',
    );
    expect(await balanceOf(pedroId)).toBe(0);

    const correctionAlert = (await alertsOf(occurrenceId)).find((alert) => alert.kind === 'correction_made');
    expect(correctionAlert).toMatchObject({
      delivery: 'now',
      payload: { reason: 'Mochila sem o caderno', reversed: 25, absorbed: 15 },
    });

    // Pedro redoes it and it is approved again: a new credit in cycle 1.
    await act(clients.pedro, 'adjust_occurrence', { occurrence_id: occurrenceId });
    await act(clients.pedro, 'complete_occurrence', { occurrence_id: occurrenceId });
    const approvedAgain = await act(clients.ana, 'approve_occurrence', { occurrence_id: occurrenceId });
    expect(approvedAgain.mark).toBe('reminded');
    expect(await ledgerOf(occurrenceId)).toContainEqual({ amount: 25, kind: 'credit', occurrence_cycle: 1 });
    expect(await balanceOf(pedroId)).toBe(25);
  });
});

describe('correction window', () => {
  it('closed 24h after the approval', async () => {
    const occurrenceId = await occurrenceFor(family.lia, { needsConfirmation: true });
    await startAndComplete(clients.lia, occurrenceId);
    await act(clients.ana, 'approve_occurrence', { occurrence_id: occurrenceId });
    await admin
      .from('occurrences')
      .update({ approved_at: hoursAgo(25), done_at: hoursAgo(25) })
      .eq('id', occurrenceId);

    const { error } = await call(clients.ana, 'correct_occurrence', { occurrence_id: occurrenceId, reason: 'Tarde' });
    expectRuleError(error, 'correction_window_closed');
  });

  it('without confirmation the window counts from done_at', async () => {
    const late = await occurrenceFor(family.lia);
    await startAndComplete(clients.lia, late);
    await admin.from('occurrences').update({ done_at: hoursAgo(25) }).eq('id', late);
    const closed = await call(clients.ana, 'correct_occurrence', { occurrence_id: late, reason: 'Tarde' });
    expectRuleError(closed.error, 'correction_window_closed');

    const recent = await occurrenceFor(family.lia);
    await startAndComplete(clients.lia, recent);
    await admin.from('occurrences').update({ done_at: hoursAgo(23) }).eq('id', recent);
    const corrected = await act<Correction>(clients.ana, 'correct_occurrence', { occurrence_id: recent, reason: 'Refazer' });
    expect(corrected).toMatchObject({ occurrence: { status: 'in_review' }, reversed: 0, absorbed: 0 });
    // No crystals: nothing in the ledger.
    expect(await ledgerOf(recent)).toEqual([]);
  });
});

describe('correction (B4-3)', () => {
  it('the balance covers it: all of it leaves the balance, nothing absorbed; the redo gets "reminded"', async () => {
    const occurrenceId = await occurrenceFor(family.bia, { needsConfirmation: true, crystals: 10 });
    await startAndComplete(clients.bia, occurrenceId);
    await act(clients.ana, 'approve_occurrence', { occurrence_id: occurrenceId });
    const before = await balanceOf(family.bia.profileId);
    expect(await act<{ credit: number; balance: number }[]>(clients.bruno, 'correction_preview', { occurrence_id: occurrenceId })).toEqual([
      { credit: 10, balance: before },
    ]);
    const result = await act<Correction>(clients.bruno, 'correct_occurrence', { occurrence_id: occurrenceId, reason: 'Faltou o estojo' });
    expect(result).toMatchObject({ reversed: 10, absorbed: 0, occurrence: { status: 'in_review', revision_note: 'Faltou o estojo' } });
    expect(await balanceOf(family.bia.profileId)).toBe(before - 10);
    expect((await ledgerOf(occurrenceId)).map((entry) => entry.kind)).not.toContain('family_adjustment');

    await act(clients.bia, 'adjust_occurrence', { occurrence_id: occurrenceId });
    await act(clients.bia, 'complete_occurrence', { occurrence_id: occurrenceId });
    expect((await act(clients.ana, 'approve_occurrence', { occurrence_id: occurrenceId })).mark).toBe('reminded');
  });

  it('two guardians at once: one corrects, the other gets already_corrected with who, when and the note', async () => {
    const occurrenceId = await occurrenceFor(family.joao, { needsConfirmation: true, crystals: 5 });
    await startAndComplete(clients.joao, occurrenceId);
    await act(clients.ana, 'approve_occurrence', { occurrence_id: occurrenceId });

    const results = await Promise.all([
      call<Correction>(clients.ana, 'correct_occurrence', { occurrence_id: occurrenceId, reason: 'Da Ana' }),
      call<Correction>(clients.bruno, 'correct_occurrence', { occurrence_id: occurrenceId, reason: 'Do Bruno' }),
    ]);
    const winner = results.find((result) => !result.error);
    const loser = results.find((result) => result.error);
    expect(winner).toBeDefined();
    expectRuleError(loser?.error ?? null, 'already_corrected');
    const detail = JSON.parse(loser?.error?.details ?? '{}');
    const winnerNote = winner?.data.occurrence.revision_note;
    expect(detail.corrected_by_name).toBe(winnerNote === 'Da Ana' ? names.get(family.ana.profileId) : names.get(family.bruno.profileId));
    expect(detail.note).toBe(winnerNote);
    expect(Number.isNaN(Date.parse(detail.corrected_at))).toBe(false);
    // Reversed once.
    expect((await ledgerOf(occurrenceId)).filter((entry) => entry.kind === 'reversal')).toHaveLength(1);
  });

  it('a revision is not a correction: correcting an item in review is invalid_transition', async () => {
    const occurrenceId = await occurrenceFor(family.joao, { needsConfirmation: true });
    await startAndComplete(clients.joao, occurrenceId);
    await act(clients.ana, 'request_revision', { occurrence_id: occurrenceId, note: 'Falta' });
    expectRuleError((await call(clients.bruno, 'correct_occurrence', { occurrence_id: occurrenceId, reason: 'x' })).error, 'invalid_transition');
  });

  it('the preview is only for the family’s guardians', async () => {
    const occurrenceId = await occurrenceFor(family.joao, { crystals: 3 });
    expectRuleError((await call(clients.joao, 'correction_preview', { occurrence_id: occurrenceId })).error, 'not_allowed_for_actor');
    const otherGuardian = await signIn(other.guardian.email);
    expectRuleError((await call(otherGuardian, 'correction_preview', { occurrence_id: occurrenceId })).error, 'not_found');
  });
});

describe('batch approval', () => {
  it('returns one row per id and an error does not undo the others', async () => {
    const first = await occurrenceFor(family.lia, { needsConfirmation: true });
    const second = await occurrenceFor(family.lia, { needsConfirmation: true });
    const approved = await occurrenceFor(family.lia, { needsConfirmation: true });
    for (const id of [first, second, approved]) await startAndComplete(clients.lia, id);
    await act(clients.ana, 'approve_occurrence', { occurrence_id: approved });

    const otherTask = await otherFixtures.createTask({ needsConfirmation: true });
    const otherOccurrence = await otherFixtures.createOccurrence(otherTask, {
      needsConfirmation: true,
      extra: { status: 'awaiting_confirmation', awaiting_confirmation_since: new Date().toISOString() },
    });

    type Row = { occurrence_id: string; result: string; error_code: string | null; detail: { approved_by: string } | null };
    const rows = await act<Row[]>(clients.ana, 'approve_occurrences', {
      occurrence_ids: [first, second, approved, otherOccurrence],
    });
    expect(rows.map(({ occurrence_id, result, error_code }) => ({ occurrence_id, result, error_code }))).toEqual([
      { occurrence_id: first, result: 'approved', error_code: null },
      { occurrence_id: second, result: 'approved', error_code: null },
      { occurrence_id: approved, result: 'already_approved', error_code: null },
      { occurrence_id: otherOccurrence, result: 'error', error_code: 'not_found' },
    ]);
    expect(rows[2]?.detail?.approved_by).toBe(family.ana.profileId);

    const stored = await admin.from('occurrences').select('id, status').in('id', [first, second, otherOccurrence]);
    const statusById = Object.fromEntries((stored.data ?? []).map((row) => [row.id, row.status]));
    expect(statusById).toEqual({ [first]: 'done', [second]: 'done', [otherOccurrence]: 'awaiting_confirmation' });
  });
});

describe('batch approval, for the confirmation queue (B4-1)', () => {
  type Row = {
    occurrence_id: string;
    result: string;
    error_code: string | null;
    detail: { approved_by: string | null; approved_by_name: string | null; approved_at: string } | null;
  };

  it('one already approved by another guardian comes back with who approved it and when', async () => {
    const mine = await occurrenceFor(family.marina, { needsConfirmation: true, crystals: 5 });
    const brunos = await occurrenceFor(family.marina, { needsConfirmation: true, crystals: 5 });
    for (const id of [mine, brunos]) await startAndComplete(clients.marina, id);
    const approvedByBruno = await act(clients.bruno, 'approve_occurrence', { occurrence_id: brunos });

    const rows = await act<Row[]>(clients.ana, 'approve_occurrences', { occurrence_ids: [mine, brunos] });
    expect(rows.map(({ occurrence_id, result }) => ({ occurrence_id, result }))).toEqual([
      { occurrence_id: mine, result: 'approved' },
      { occurrence_id: brunos, result: 'already_approved' },
    ]);
    expect(rows[1]?.detail).toMatchObject({
      approved_by: family.bruno.profileId,
      approved_by_name: names.get(family.bruno.profileId),
    });
    expect(Date.parse(rows[1]?.detail?.approved_at ?? '')).toBe(Date.parse(approvedByBruno.approved_at ?? ''));

    // Each approval in the batch is in the audit log, by the guardian who did it.
    const audit = await admin.from('audit_log').select('actor_id').eq('entity_id', mine).eq('action', 'approve');
    expect(audit.data).toEqual([{ actor_id: family.ana.profileId }]);
  });

  it('a repeated batch (and an id twice in one) never credits twice', async () => {
    const id = await occurrenceFor(family.joao, { needsConfirmation: true, crystals: 7 });
    await startAndComplete(clients.joao, id);
    const before = await balanceOf(family.joao.profileId);

    const first = await act<Row[]>(clients.ana, 'approve_occurrences', { occurrence_ids: [id, id] });
    expect(first.map((row) => row.result)).toEqual(['approved']);
    const again = await act<Row[]>(clients.bruno, 'approve_occurrences', { occurrence_ids: [id] });
    expect(again.map((row) => row.result)).toEqual(['already_approved']);
    expect(again[0]?.detail?.approved_by).toBe(family.ana.profileId);

    expect((await ledgerOf(id)).filter((entry) => entry.kind === 'credit')).toEqual([
      { amount: 7, kind: 'credit', occurrence_cycle: 0 },
    ]);
    expect(await balanceOf(family.joao.profileId)).toBe(before + 7);
  });

  it('a child cannot call it: not_allowed_for_actor for the whole call, nothing approved', async () => {
    const id = await occurrenceFor(family.bia, { needsConfirmation: true });
    await startAndComplete(clients.bia, id);
    expectRuleError((await call(clients.bia, 'approve_occurrences', { occurrence_ids: [id] })).error, 'not_allowed_for_actor');
    const stored = await admin.from('occurrences').select('status').eq('id', id).single();
    expect(stored.data?.status).toBe('awaiting_confirmation');
  });

  it('a family neither sees nor approves the queue of another', async () => {
    const id = await occurrenceFor(family.pedro, { needsConfirmation: true });
    await startAndComplete(clients.pedro, id);
    const otherGuardian = await signIn(other.guardian.email);

    const seen = await otherGuardian.from('occurrences').select('id').eq('status', 'awaiting_confirmation').eq('id', id);
    expect(seen.data).toEqual([]);
    const rows = await act<Row[]>(otherGuardian, 'approve_occurrences', { occurrence_ids: [id] });
    expect(rows).toEqual([{ occurrence_id: id, result: 'error', error_code: 'not_found', detail: null }]);
    const stored = await admin.from('occurrences').select('status').eq('id', id).single();
    expect(stored.data?.status).toBe('awaiting_confirmation');
  });
});

describe('system_approve_due', () => {
  it('approves only what waited 24h or more, as the system, with the auto_approved alert', async () => {
    const awaiting = (hours: number) => ({
      needsConfirmation: true,
      crystals: 5,
      extra: { status: 'awaiting_confirmation', awaiting_confirmation_since: hoursAgo(hours) },
    });
    const taskId = await createTask({ needsConfirmation: true, crystals: 5 });
    const due = await createOccurrence(taskId, { ...awaiting(25), day: addDays(today, -1) });
    const notYet = await createOccurrence(taskId, awaiting(23));

    expect(await act<number>(admin, 'system_approve_due')).toBeGreaterThanOrEqual(1);

    const stored = await admin
      .from('occurrences')
      .select('id, status, approved_by, approved_at')
      .in('id', [due, notYet]);
    const byId = Object.fromEntries((stored.data ?? []).map((row) => [row.id, row]));
    expect(byId[due]).toMatchObject({ status: 'done', approved_by: null });
    expect(byId[due]?.approved_at).not.toBeNull();
    expect(byId[notYet]?.status).toBe('awaiting_confirmation');

    expect(await ledgerOf(due)).toEqual([{ amount: 5, kind: 'credit', occurrence_cycle: 0 }]);
    expect((await alertsOf(due)).map((alert) => [alert.kind, alert.delivery])).toEqual([['auto_approved', 'now']]);
    const audit = await admin.from('audit_log').select('actor_id, action').eq('entity_id', due).single();
    expect(audit.data).toEqual({ actor_id: null, action: 'approve' });
  });

  it('is not callable by a signed-in user', async () => {
    const { error } = await clients.ana.rpc('system_approve_due');
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});

describe('badges', () => {
  it('step_by_step only when every step is marked', async () => {
    const partial = await occurrenceFor(family.marina, { steps: 2 });
    await act(clients.marina, 'start_occurrence', { occurrence_id: partial });
    await act(clients.marina, 'mark_step', { occurrence_id: partial, step_position: 0, done: true });
    await act(clients.marina, 'complete_occurrence', { occurrence_id: partial });
    expect(await badgesOf(family.marina.profileId)).not.toContainEqual({ type: 'step_by_step', skill_id: null });

    const full = await occurrenceFor(family.marina, { steps: 2 });
    await act(clients.marina, 'start_occurrence', { occurrence_id: full });
    for (const position of [0, 1]) {
      await act(clients.marina, 'mark_step', { occurrence_id: full, step_position: position, done: true });
    }
    await act(clients.marina, 'complete_occurrence', { occurrence_id: full });
    expect(await badgesOf(family.marina.profileId)).toContainEqual({ type: 'step_by_step', skill_id: null });
  });

  it('path_opened and on_my_own when moving up, no repeats, kept after moving down', async () => {
    const biaId = family.bia.profileId;
    const skill = await createSkill('Bia skill');
    const taskId = await createTask({ childId: biaId, skills: [{ skillId: skill, primary: true }] });
    const history = (day: number, mark: string) =>
      createOccurrence(taskId, {
        childId: biaId,
        day: addDays(today, day),
        finished: { status: 'done', mark, footprints: [{ skillId: skill, weight: 1 }] },
      });
    const completeOn = async (day: number, extra: Record<string, unknown> = {}) => {
      const id = await createOccurrence(taskId, { childId: biaId, day: addDays(today, day), extra });
      return startAndComplete(clients.bia, id);
    };
    const skillBadges = async () =>
      (await badgesOf(biaId)).filter((badge) => badge.skill_id === skill || badge.type === 'map_revealed');

    // Up to with_reminder: 4 reminded in the history + 1 reminded (two reminders sent).
    for (const day of [-10, -9, -8, -7]) await history(day, 'reminded');
    expect((await completeOn(-6, { reminders_sent: 2 })).mark).toBe('reminded');
    expect((await levelOf(biaId, skill))?.level).toBe('with_reminder');
    expect(await skillBadges()).toEqual([{ type: 'path_opened', skill_id: skill }]);

    // Up to independent: the only active skill, so the map is revealed too.
    for (const day of [-5, -4, -3, -2]) await history(day, 'independent');
    const reachedTop = await completeOn(-1);
    expect((await levelOf(biaId, skill))?.level).toBe('independent');
    expect(await skillBadges()).toEqual(
      expect.arrayContaining([
        { type: 'path_opened', skill_id: skill },
        { type: 'on_my_own', skill_id: skill },
        { type: 'map_revealed', skill_id: null },
      ]),
    );
    expect((await alertsOf(reachedTop.id)).map((alert) => alert.kind)).toContain('level_up');

    // Down: 3 not_done in the latest 5. Badges stay.
    for (const day of [1, 2, 3]) {
      await createOccurrence(taskId, { childId: biaId, day: addDays(today, day), finished: { status: 'not_done' } });
    }
    const wentDown = await completeOn(4);
    expect((await levelOf(biaId, skill))?.level).toBe('with_reminder');
    const downAlert = (await alertsOf(wentDown.id)).find((alert) => alert.kind === 'level_down');
    expect(downAlert?.payload).toEqual({ skill_id: skill, from: 'independent', to: 'with_reminder' });

    // Up again: on_my_own is not awarded twice.
    for (const day of [5, 6, 7]) await history(day, 'independent');
    await completeOn(8);
    expect((await levelOf(biaId, skill))?.level).toBe('independent');
    const types = (await skillBadges()).map((badge) => badge.type).sort();
    expect(types).toEqual(['map_revealed', 'on_my_own', 'path_opened']);
  });
});

describe('children cannot act as guardians', () => {
  it('cannot approve, request a revision, correct or cancel', async () => {
    const lia = clients.lia;
    const awaiting = await occurrenceFor(family.lia, { needsConfirmation: true });
    await startAndComplete(lia, awaiting);
    expectRuleError((await call(lia, 'approve_occurrence', { occurrence_id: awaiting })).error, 'not_allowed_for_actor');
    expectRuleError(
      (await call(lia, 'request_revision', { occurrence_id: awaiting, note: 'Eu mesma' })).error,
      'not_allowed_for_actor',
    );

    const done = await occurrenceFor(family.lia);
    await startAndComplete(lia, done);
    expectRuleError(
      (await call(lia, 'correct_occurrence', { occurrence_id: done, reason: 'Eu mesma' })).error,
      'not_allowed_for_actor',
    );

    const todo = await occurrenceFor(family.lia);
    expectRuleError((await call(lia, 'cancel_occurrence', { occurrence_id: todo })).error, 'not_allowed_for_actor');
  });

  it('a guardian cancels any status that is not final', async () => {
    const todo = await occurrenceFor(family.lia);
    expect((await act(clients.ana, 'cancel_occurrence', { occurrence_id: todo })).status).toBe('canceled');
    const again = await call(clients.ana, 'cancel_occurrence', { occurrence_id: todo });
    expectRuleError(again.error, 'invalid_transition');
  });

  it('a child does not read alerts', async () => {
    const { data, error } = await clients.lia.from('alerts').select('id');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});

describe('alerts', () => {
  it('completing without confirmation creates a digest alert', async () => {
    const occurrenceId = await occurrenceFor(family.lia);
    await startAndComplete(clients.lia, occurrenceId);
    expect((await alertsOf(occurrenceId)).map((alert) => [alert.kind, alert.delivery])).toEqual([
      ['completed_without_confirmation', 'digest'],
    ]);
  });

  it('mark_alerts_read adds each reader once', async () => {
    const occurrenceId = await occurrenceFor(family.lia);
    await act(clients.lia, 'start_occurrence', { occurrence_id: occurrenceId });
    await act(clients.lia, 'request_help', { occurrence_id: occurrenceId });
    const [alert] = await alertsOf(occurrenceId);
    const alertId = alert?.id as string;

    type Read = { id: string; read_by: string[] };
    await act<Read[]>(clients.ana, 'mark_alerts_read', { alert_ids: [alertId] });
    const twice = await act<Read[]>(clients.ana, 'mark_alerts_read', { alert_ids: [alertId] });
    expect(twice.map((row) => row.read_by)).toEqual([[family.ana.profileId]]);
    const both = await act<Read[]>(clients.bruno, 'mark_alerts_read', { alert_ids: [alertId] });
    expect(both[0]?.read_by).toEqual([family.ana.profileId, family.bruno.profileId]);

    const byChild = await call(clients.lia, 'mark_alerts_read', { alert_ids: [alertId] });
    expectRuleError(byChild.error, 'not_allowed_for_actor');
  });

  it('nobody writes alerts directly', async () => {
    const { error } = await clients.ana.from('alerts').insert({ family_id: family.familyId, kind: 'not_done' });
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});
