// Integration tests for the crystal statement (B4-7): crystal_summary and list_crystal_statement.
// Who reads what, the author of each entry, the page by page reading and the correction the
// balance did not cover (two linked entries). They run against the local Supabase.
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { act, call, createTimezoneFamily, expectRuleError, occurrenceFixtures } from './occurrence-fixtures';
import { PERMISSION_DENIED, admin, anonClient, cleanup, createChild, createGuardian, insertRow, runId, signIn, type TestProfile } from './support';

interface StatementRow {
  id: string;
  kind: 'credit' | 'redemption' | 'reversal' | 'family_adjustment';
  amount: number;
  created_at: string;
  occurrence_id: string | null;
  task_title: string | null;
  reason: string | null;
  reverses_id: string | null;
  linked_id: string | null;
  author_kind: 'guardian' | 'child' | 'system';
  author_name: string | null;
}

let familyId: string;
let ana: TestProfile;
let bruno: TestProfile;
let lia: TestProfile;
let marina: TestProfile;
let pedro: TestProfile;
let bia: TestProfile;
let other: { familyId: string; guardian: TestProfile; child: TestProfile };
const clients = {} as Record<'ana' | 'bruno' | 'lia' | 'marina' | 'pedro' | 'otherGuardian' | 'otherChild', SupabaseClient>;

const { createTask, createOccurrence } = occurrenceFixtures(() => ({
  familyId,
  guardianProfileId: ana.profileId,
  defaultChildId: lia.profileId,
}));

async function taskFor(child: TestProfile, options: { crystals: number; needsConfirmation?: boolean; title?: string }) {
  const taskId = await createTask({ childId: child.profileId, crystals: options.crystals, needsConfirmation: options.needsConfirmation });
  if (options.title) await admin.from('tasks').update({ title: options.title }).eq('id', taskId);
  return createOccurrence(taskId, { childId: child.profileId, crystals: options.crystals, needsConfirmation: options.needsConfirmation });
}

async function complete(client: SupabaseClient, occurrenceId: string) {
  await act(client, 'start_occurrence', { occurrence_id: occurrenceId });
  return act(client, 'complete_occurrence', { occurrence_id: occurrenceId });
}

const statement = (client: SupabaseClient, childId: string, page: Record<string, unknown> = {}) =>
  act<StatementRow[]>(client, 'list_crystal_statement', { child_id: childId, ...page });
const summary = async (client: SupabaseClient, childId: string) =>
  (await act<{ balance: number; on_the_way: number }[]>(client, 'crystal_summary', { child_id: childId }))[0];

beforeAll(async () => {
  familyId = await createTimezoneFamily(`Crystal family ${runId}`);
  ana = await createGuardian(familyId, 'cs-ana');
  bruno = await createGuardian(familyId, 'cs-bruno');
  lia = await createChild(familyId, 'cs-lia');
  marina = await createChild(familyId, 'cs-marina');
  pedro = await createChild(familyId, 'cs-pedro');
  bia = await createChild(familyId, 'cs-bia');
  const otherFamilyId = await createTimezoneFamily(`Crystal other family ${runId}`);
  other = { familyId: otherFamilyId, guardian: await createGuardian(otherFamilyId, 'cs-other'), child: await createChild(otherFamilyId, 'cs-other') };
  clients.ana = await signIn(ana.email);
  clients.bruno = await signIn(bruno.email);
  clients.lia = await signIn(lia.email);
  clients.marina = await signIn(marina.email);
  clients.pedro = await signIn(pedro.email);
  clients.otherGuardian = await signIn(other.guardian.email);
  clients.otherChild = await signIn(other.child.email);
});

afterAll(cleanup);

describe('crystal_summary', () => {
  it('a child with nothing yet: 0 and 0', async () => {
    expect(await summary(clients.ana, bia.profileId)).toEqual({ balance: 0, on_the_way: 0 });
  });

  it('on the way apart: done and waiting for confirmation counts there, not in the balance; approved moves it', async () => {
    const occurrenceId = await taskFor(marina, { crystals: 15, needsConfirmation: true });
    await complete(clients.marina, occurrenceId);
    expect(await summary(clients.marina, marina.profileId)).toEqual({ balance: 0, on_the_way: 15 });

    await act(clients.ana, 'approve_occurrence', { occurrence_id: occurrenceId });
    expect(await summary(clients.marina, marina.profileId)).toEqual({ balance: 15, on_the_way: 0 });
  });
});

describe('list_crystal_statement', () => {
  it('the author: the child who completed without confirmation, the guardian who approved, the system otherwise', async () => {
    const own = await taskFor(lia, { crystals: 20, title: 'Preparar a mochila' });
    await complete(clients.lia, own);
    const approved = await taskFor(lia, { crystals: 10, needsConfirmation: true, title: 'Arrumar a cama' });
    await complete(clients.lia, approved);
    await act(clients.bruno, 'approve_occurrence', { occurrence_id: approved });
    // A credit with no action of anyone behind it (the automatic approval): the system.
    const automatic = await taskFor(lia, { crystals: 5, title: 'Regar as plantas' });
    await insertRow('ledger_entries', {
      family_id: familyId,
      child_id: lia.profileId,
      amount: 5,
      kind: 'credit',
      occurrence_id: automatic,
      occurrence_cycle: 0,
      idempotency_key: `credit:${automatic}:0`,
    });

    const rows = await statement(clients.lia, lia.profileId);
    expect(rows.map((row) => [row.task_title, row.amount, row.author_kind, row.author_name])).toEqual([
      ['Regar as plantas', 5, 'system', null],
      ['Arrumar a cama', 10, 'guardian', 'Guardian cs-bruno'],
      ['Preparar a mochila', 20, 'child', 'Child cs-lia'],
    ]);
    expect(rows.every((row) => row.kind === 'credit' && row.linked_id === null)).toBe(true);
    // The guardians read the same.
    expect(await statement(clients.ana, lia.profileId)).toEqual(rows);
  });

  it('a correction the balance does not cover: the reversal and the family\'s adjustment, two entries linked to each other', async () => {
    const occurrenceId = await taskFor(pedro, { crystals: 25, title: 'Lavar a louça' });
    await complete(clients.pedro, occurrenceId);
    // Pedro spends 15 in the store (simulated; the store comes in block 5).
    await insertRow('ledger_entries', {
      family_id: familyId,
      child_id: pedro.profileId,
      amount: -15,
      kind: 'redemption',
      author_id: pedro.profileId,
      reason: 'Escolher o filme',
      idempotency_key: `redemption-${occurrenceId}`,
    });
    await act(clients.ana, 'correct_occurrence', { occurrence_id: occurrenceId, reason: 'Ficou louça na pia' });

    const rows = await statement(clients.ana, pedro.profileId);
    const reversal = rows.find((row) => row.kind === 'reversal')!;
    const adjustment = rows.find((row) => row.kind === 'family_adjustment')!;
    expect(reversal).toMatchObject({ amount: -25, task_title: 'Lavar a louça', author_kind: 'guardian', author_name: 'Guardian cs-ana', linked_id: adjustment.id });
    expect(adjustment).toMatchObject({ amount: 15, task_title: 'Lavar a louça', reason: 'ajuste absorvido pela família', author_kind: 'guardian', linked_id: reversal.id });
    expect(reversal.created_at).toBe(adjustment.created_at);
    // Newest first: the pair, then the redemption, then the credit.
    expect(rows.slice(2).map((row) => [row.kind, row.amount, row.reason, row.author_kind])).toEqual([
      ['redemption', -15, 'Escolher o filme', 'child'],
      ['credit', 25, null, 'child'],
    ]);
    expect(await summary(clients.pedro, pedro.profileId)).toEqual({ balance: 0, on_the_way: 0 });
    // The child reads the same two linked entries.
    expect(await statement(clients.pedro, pedro.profileId)).toEqual(rows);
  });

  it('page by page, newest first: the pages together are the whole statement, with no entry twice', async () => {
    for (let index = 0; index < 5; index++) {
      await insertRow('ledger_entries', {
        family_id: familyId,
        child_id: bia.profileId,
        amount: index + 1,
        kind: 'family_adjustment',
        author_id: ana.profileId,
        reason: `Ajuste ${index}`,
        idempotency_key: `page-${runId}-${index}`,
      });
    }
    const whole = await statement(clients.ana, bia.profileId);
    expect(whole).toHaveLength(5);
    const sorted = [...whole].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
    expect(whole.map((row) => row.id)).toEqual(sorted.map((row) => row.id));

    const pages: StatementRow[] = [];
    let cursor: Record<string, unknown> = {};
    for (;;) {
      const page = await statement(clients.ana, bia.profileId, { ...cursor, max_count: 2 });
      pages.push(...page);
      if (page.length < 2) break;
      const last = page[page.length - 1]!;
      cursor = { before_created_at: last.created_at, before_id: last.id };
    }
    expect(pages.map((row) => row.id)).toEqual(whole.map((row) => row.id));
  });

  it('invalid pages: a size out of 1..100, or half a cursor', async () => {
    expectRuleError((await call(clients.ana, 'list_crystal_statement', { child_id: lia.profileId, max_count: 0 })).error, 'invalid_input');
    expectRuleError((await call(clients.ana, 'list_crystal_statement', { child_id: lia.profileId, max_count: 101 })).error, 'invalid_input');
    expectRuleError(
      (await call(clients.ana, 'list_crystal_statement', { child_id: lia.profileId, before_created_at: new Date().toISOString() })).error,
      'invalid_input',
    );
  });
});

describe('who reads', () => {
  it("a child reads only their own: a sibling's statement and balance are not_found", async () => {
    expectRuleError((await call(clients.lia, 'list_crystal_statement', { child_id: marina.profileId })).error, 'not_found');
    expectRuleError((await call(clients.lia, 'crystal_summary', { child_id: marina.profileId })).error, 'not_found');
  });

  it('another family: neither its guardian nor its child reads them; and they read nothing of the ledger table either', async () => {
    for (const client of [clients.otherGuardian, clients.otherChild]) {
      expectRuleError((await call(client, 'list_crystal_statement', { child_id: lia.profileId })).error, 'not_found');
      expectRuleError((await call(client, 'crystal_summary', { child_id: lia.profileId })).error, 'not_found');
      const { data } = await client.from('ledger_entries').select('id').eq('child_id', lia.profileId);
      expect(data).toEqual([]);
    }
  });

  it('a guardian reads every child of the family; a profile that is not a child is not_found', async () => {
    for (const child of [lia, marina, pedro, bia]) {
      expect((await call(clients.bruno, 'list_crystal_statement', { child_id: child.profileId })).error).toBeNull();
    }
    expectRuleError((await call(clients.ana, 'crystal_summary', { child_id: bruno.profileId })).error, 'not_found');
  });

  it('without a session: the functions are not open to anon', async () => {
    const { error } = await anonClient().rpc('crystal_summary', { child_id: lia.profileId });
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});
