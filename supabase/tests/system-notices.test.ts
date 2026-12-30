// Integration tests for the alerts center's "what the system did": list_system_notices,
// mark_notices_read and audit_log_reads (read or not read, by guardian). Two families, two guardians
// in one of them, a child that reads nothing.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { act, call, createTimezoneFamily, expectRuleError, occurrenceFixtures } from './occurrence-fixtures';
import {
  PERMISSION_DENIED,
  admin,
  anonClient,
  cleanup,
  createChild,
  createGuardian,
  runId,
  signIn,
  signInAnonymously,
  type TestProfile,
} from './support';

interface Notice {
  id: string;
  seq: number;
  action: string;
  entity: string;
  entity_id: string;
  created_at: string;
  actor_id: string | null;
  actor_name: string | null;
  child_id: string | null;
  task_id: string | null;
  task_title: string | null;
  read: boolean;
}

const asOf = new Date().toISOString();
const hoursBefore = (hours: number) => new Date(Date.parse(asOf) - hours * 3_600_000).toISOString();

interface NoticesFamily extends ReturnType<typeof occurrenceFixtures> {
  familyId: string;
  ana: TestProfile;
  child: TestProfile;
}

async function setupFamily(label: string): Promise<NoticesFamily> {
  const familyId = await createTimezoneFamily(`Notices ${label} ${runId}`);
  const ana = await createGuardian(familyId, `notices-${label}`);
  const child = await createChild(familyId, `notices-${label}`);
  const fixtures = occurrenceFixtures(() => ({ familyId, guardianProfileId: ana.profileId, defaultChildId: child.profileId }));
  return { familyId, ana, child, ...fixtures };
}

/** An occurrence that waited 25h, approved by the family's jobs: one entry with a null actor. */
async function autoApproved(family: NoticesFamily): Promise<{ occurrenceId: string; taskId: string; auditId: string }> {
  const taskId = await family.createTask({ needsConfirmation: true });
  const occurrenceId = await family.createOccurrence(taskId, {
    needsConfirmation: true,
    extra: { status: 'awaiting_confirmation', awaiting_confirmation_since: hoursBefore(25) },
  });
  await act(admin, 'run_family_jobs', { family_id: family.familyId, as_of: asOf });
  const { data, error } = await admin
    .from('audit_log')
    .select('id, actor_id')
    .eq('entity_id', occurrenceId)
    .eq('action', 'approve')
    .single();
  if (error) throw error;
  expect(data.actor_id).toBeNull();
  return { occurrenceId, taskId, auditId: data.id };
}

const notices = async (client: SupabaseClient) => act<Notice[]>(client, 'list_system_notices', {});

let family: NoticesFamily;
let other: NoticesFamily;
let bruno: TestProfile;
let clients: { ana: SupabaseClient; bruno: SupabaseClient; child: SupabaseClient; otherGuardian: SupabaseClient };
let approved: { occurrenceId: string; taskId: string; auditId: string };
let byAna: string;
let theirs: { auditId: string };

beforeAll(async () => {
  family = await setupFamily('main');
  other = await setupFamily('other');
  bruno = await createGuardian(family.familyId, 'notices-bruno');
  clients = {
    ana: await signIn(family.ana.email),
    bruno: await signIn(bruno.email),
    child: await signIn(family.child.email),
    otherGuardian: await signIn(other.ana.email),
  };
  approved = await autoApproved(family);
  theirs = await autoApproved(other);

  // A change with an actor: Ana cancels an occurrence. It is not the system's, so it is no notice.
  const canceled = await family.createOccurrence(await family.createTask());
  await act(clients.ana, 'cancel_occurrence', { occurrence_id: canceled });
  const { data, error } = await admin
    .from('audit_log')
    .select('id')
    .eq('entity_id', canceled)
    .eq('action', 'cancel')
    .single();
  if (error) throw error;
  byAna = data.id;
});

afterAll(cleanup);

describe('list_system_notices', () => {
  it('lists the system’s changes of the family, with the child and the task, newest first', async () => {
    const list = await notices(clients.ana);
    const notice = list.find((entry) => entry.id === approved.auditId);
    expect(notice).toMatchObject({
      action: 'approve',
      entity: 'occurrence',
      entity_id: approved.occurrenceId,
      child_id: family.child.profileId,
      task_id: approved.taskId,
      task_title: 'Test task',
      read: false,
    });
    expect(list.map((entry) => entry.id)).not.toContain(byAna);
    expect(list.map((entry) => entry.id)).not.toContain(theirs.auditId);
    const seqs = list.map((entry) => entry.seq);
    expect(seqs).toEqual([...seqs].sort((a, b) => b - a));
  });

  it('keeps max_count between 1 and 100', async () => {
    expect(await act<Notice[]>(clients.ana, 'list_system_notices', { max_count: 0 })).toHaveLength(1);
  });
});

describe('mark_notices_read', () => {
  it('marks only for the calling guardian; another guardian still sees it unread', async () => {
    const marked = await act<number>(clients.ana, 'mark_notices_read', {
      audit_ids: [approved.auditId, byAna, theirs.auditId],
    });
    expect(marked).toBe(1);
    expect(await act<number>(clients.ana, 'mark_notices_read', { audit_ids: [approved.auditId] })).toBe(0);

    expect((await notices(clients.ana)).find((entry) => entry.id === approved.auditId)?.read).toBe(true);
    expect((await notices(clients.bruno)).find((entry) => entry.id === approved.auditId)?.read).toBe(false);

    const anaReads = await clients.ana.from('audit_log_reads').select('audit_id, profile_id');
    expect(anaReads.data).toEqual([{ audit_id: approved.auditId, profile_id: family.ana.profileId }]);
    const brunoReads = await clients.bruno.from('audit_log_reads').select('audit_id');
    expect(brunoReads.data).toEqual([]);
  });

  it('the other family neither sees nor marks this family’s entries', async () => {
    const list = await notices(clients.otherGuardian);
    // Their auto approval and the badge it earned (Começo da jornada, B5-1): only their child's.
    expect(list.map((entry) => entry.id)).toContain(theirs.auditId);
    expect(list.map((entry) => entry.child_id)).toEqual(list.map(() => other.child.profileId));
    expect(await act<number>(clients.otherGuardian, 'mark_notices_read', { audit_ids: [approved.auditId] })).toBe(0);
    const reads = await clients.otherGuardian.from('audit_log_reads').select('audit_id');
    expect(reads.data).toEqual([]);
  });

  it('nobody writes audit_log_reads directly', async () => {
    const { error } = await clients.bruno
      .from('audit_log_reads')
      .insert({ audit_id: approved.auditId, profile_id: bruno.profileId });
    expect(error?.code).toBe(PERMISSION_DENIED);
  });
});

describe('corrections by the other guardians (B4-3)', () => {
  it('Bruno’s correction shows to Ana with his name, not to Bruno; Ana can mark it read', async () => {
    const taskId = await family.createTask({ needsConfirmation: true, crystals: 4 });
    const occurrenceId = await family.createOccurrence(taskId, { needsConfirmation: true });
    await act(clients.child, 'start_occurrence', { occurrence_id: occurrenceId });
    await act(clients.child, 'complete_occurrence', { occurrence_id: occurrenceId });
    await act(clients.ana, 'approve_occurrence', { occurrence_id: occurrenceId });
    await act(clients.bruno, 'correct_occurrence', { occurrence_id: occurrenceId, reason: 'Faltou o caderno' });

    const forAna = (await notices(clients.ana)).find((entry) => entry.entity_id === occurrenceId && entry.action === 'correct');
    expect(forAna).toMatchObject({
      actor_id: bruno.profileId,
      actor_name: 'Guardian notices-bruno',
      child_id: family.child.profileId,
      task_id: taskId,
      read: false,
    });
    // Approvals by a guardian are not notices; Bruno does not see his own correction.
    expect((await notices(clients.ana)).filter((entry) => entry.entity_id === occurrenceId).map((entry) => entry.action)).toEqual(['correct']);
    expect((await notices(clients.bruno)).filter((entry) => entry.entity_id === occurrenceId)).toEqual([]);

    expect(await act<number>(clients.bruno, 'mark_notices_read', { audit_ids: [forAna!.id] })).toBe(0);
    expect(await act<number>(clients.ana, 'mark_notices_read', { audit_ids: [forAna!.id] })).toBe(1);
  });
});

describe('a child and visitors', () => {
  it('a child neither lists, marks nor reads the reads', async () => {
    expectRuleError((await call(clients.child, 'list_system_notices', {})).error, 'not_allowed_for_actor');
    expectRuleError(
      (await call(clients.child, 'mark_notices_read', { audit_ids: [approved.auditId] })).error,
      'not_allowed_for_actor',
    );
    expect((await clients.child.from('audit_log_reads').select('audit_id')).data).toEqual([]);
    expect((await clients.child.from('audit_log').select('id')).data).toEqual([]);
  });

  it('an anonymous phone is refused and a visitor has no access', async () => {
    const { client: phone } = await signInAnonymously();
    expectRuleError((await call(phone, 'list_system_notices', {})).error, 'not_allowed_for_actor');
    expect((await call(anonClient(), 'list_system_notices', {})).error?.code).toBe(PERMISSION_DENIED);
    expect((await anonClient().from('audit_log_reads').select('audit_id')).error?.code).toBe(PERMISSION_DENIED);
  });
});
