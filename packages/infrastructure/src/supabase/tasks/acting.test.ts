// Integration test against the local Supabase (B4-8, ADR-019): "Usar como [filho]" through the
// repository, as the guardian's phone does it. The same SupabaseOccurrenceRepository, given the child
// to act as, runs the child's actions as the child (the guardian's session never changes); without it,
// the guardian is the guardian again. And the password check that leaves the mode keeps the session.
import { AuthError, type ChildMember } from '@hackathon/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkPassword } from '@hackathon/infrastructure';
import type { DatabaseClient } from '../client';
import { SupabaseCrystalRepository } from '../crystals/supabase-crystal-repository';
import { SupabaseFamilyRepository } from '../family/supabase-family-repository';
import {
  admin,
  birthMonthYearsAgo,
  cleanup,
  expectFail,
  expectOk,
  password,
  publishableKey,
  signedInClient,
  trackFamily,
  url,
} from '../test-support';
import { SupabaseOccurrenceRepository } from './supabase-occurrence-repository';
import { SupabaseTaskRepository } from './supabase-task-repository';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

let client: DatabaseClient;
let guardianId: string;
let luisa: ChildMember;
let tasks: SupabaseTaskRepository;
let acting: string | null = null;
let occurrences: SupabaseOccurrenceRepository;

async function occurrenceToday(title: string, crystals: number) {
  const task = expectOk(
    await tasks.saveTask({ childId: luisa.id, title, icon: 'bed', category: 'home', daysOfWeek: EVERY_DAY, timeOfDay: '23:59', crystals }),
  );
  const { data, error } = await admin.from('occurrences').select('id').eq('task_id', task.id).single();
  if (error) throw error;
  return data.id;
}

beforeAll(async () => {
  ({ client } = await signedInClient('acting-guardian'));
  const family = new SupabaseFamilyRepository(client);
  const context = expectOk(await family.createFamily({ familyName: 'Família Lima', displayName: 'Ana', avatarColor: 'teal' }));
  trackFamily(context.family.id);
  guardianId = context.profile.id;
  luisa = expectOk(await family.addChild({ displayName: 'Luísa', birthMonth: birthMonthYearsAgo(8), mode: 'child', avatarColor: 'forest' }));
  tasks = new SupabaseTaskRepository(client);
  occurrences = new SupabaseOccurrenceRepository(client, { actingChildId: () => acting });
});

afterAll(cleanup);

describe('acting as the child', () => {
  it('with the child set, the actions are the child’s; without it, the guardian’s again', async () => {
    const occurrenceId = await occurrenceToday('Arrumar a cama', 10);

    // As the guardian (no child set), the child's action is not for this actor.
    expect(expectFail(await occurrences.startOccurrence(occurrenceId))).toMatchObject({ kind: 'rule', code: 'not_allowed_for_actor' });

    acting = luisa.id;
    expect(expectOk(await occurrences.startOccurrence(occurrenceId)).status).toBe('in_progress');
    const help = expectOk(await occurrences.requestHelp({ occurrenceId, stepPosition: null }));
    expect(help).toMatchObject({ occurrenceId, stepPosition: null, attendedAt: null });
    expect(expectOk(await occurrences.completeOccurrence(occurrenceId)).status).toBe('done');

    const { data: audit } = await admin
      .from('audit_log')
      .select('action, actor_id, acting_guardian_id')
      .eq('entity_id', occurrenceId)
      .order('seq');
    expect(audit).toEqual([
      { action: 'start', actor_id: luisa.id, acting_guardian_id: guardianId },
      { action: 'complete', actor_id: luisa.id, acting_guardian_id: guardianId },
    ]);
    // The balance moved for her, and the reads work with the guardian's own session.
    expect(expectOk(await new SupabaseCrystalRepository(client).getCrystalSummary(luisa.id))).toEqual({ balance: 10, onTheWay: 0 });
    expect(expectOk(await occurrences.getOccurrence(occurrenceId)).status).toBe('done');

    acting = null;
    const next = await occurrenceToday('Regar as plantas', 5);
    expect(expectFail(await occurrences.startOccurrence(next))).toMatchObject({ kind: 'rule', code: 'not_allowed_for_actor' });
  });
});

describe('finishFocus (B5-1)', () => {
  it('Concentração once, as the child; without a suggested time it is a rule error', async () => {
    const occurrenceId = await occurrenceToday('Ler um capítulo', 0);
    acting = luisa.id;
    expect(expectOk(await occurrences.startOccurrence(occurrenceId)).status).toBe('in_progress');
    expect(expectFail(await occurrences.finishFocus(occurrenceId))).toMatchObject({ kind: 'rule', code: 'invalid_transition' });

    const { data: occurrence } = await admin.from('occurrences').select('task_id').eq('id', occurrenceId).single();
    expect((await admin.from('tasks').update({ timer_minutes: 15 }).eq('id', occurrence!.task_id)).error).toBeNull();
    expect(expectOk(await occurrences.finishFocus(occurrenceId))).toBe(true);
    expect(expectOk(await occurrences.finishFocus(occurrenceId))).toBe(false);
    const { data: badges } = await admin.from('badges').select('type').eq('child_id', luisa.id).eq('type', 'focus');
    expect(badges).toHaveLength(1);
    acting = null;
  });
});

describe('checkPassword', () => {
  const settings = { url, key: publishableKey };

  it("the right password passes and the phone's session stays the same", async () => {
    const before = (await client.auth.getSession()).data.session;
    await expect(checkPassword(client, settings, password)).resolves.toBeUndefined();
    const after = (await client.auth.getSession()).data.session;
    expect(after?.access_token).toBe(before?.access_token);
    expect(after?.refresh_token).toBe(before?.refresh_token);
    // The session still works.
    expect(expectOk(await new SupabaseFamilyRepository(client).getMyContext())?.profile.id).toBe(guardianId);
  });

  it('a wrong or empty password is invalid_credentials', async () => {
    for (const wrong of [`${password}-wrong`, '']) {
      const error = await checkPassword(client, settings, wrong).catch((reason: unknown) => reason);
      expect(error).toBeInstanceOf(AuthError);
      expect((error as AuthError).code).toBe('invalid_credentials');
    }
  });
});
