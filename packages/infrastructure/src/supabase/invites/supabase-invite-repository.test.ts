// Integration tests against the local Supabase.
import { DEFAULT_RULES_CONFIG, readTooManyAttemptsDetail } from '@hackathon/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { admin, cleanup, expectFail, expectOk, signedInClient, trackFamily } from '../test-support';
import { SupabaseFamilyRepository } from '../family/supabase-family-repository';
import { SupabaseInviteRepository } from './supabase-invite-repository';

let invites: SupabaseInviteRepository;
let familyId: string;

beforeAll(async () => {
  const { client } = await signedInClient('inviter');
  const context = expectOk(
    await new SupabaseFamilyRepository(client).createFamily({ familyName: 'Família Melo', displayName: 'Ana', avatarColor: 'teal' }),
  );
  familyId = context.family.id;
  trackFamily(familyId);
  invites = new SupabaseInviteRepository(client);
});

afterAll(cleanup);

async function failedAttempts(userId: string) {
  const { data, error } = await admin.from('invite_attempts').select('succeeded').eq('user_id', userId);
  if (error) throw error;
  return data.filter((row) => !row.succeeded).length;
}

describe('SupabaseInviteRepository', () => {
  it('creates, lists and accepts an invite; the new guardian gets the family context', async () => {
    const created = expectOk(await invites.createInvite('Bruno'));
    expect(created).toEqual({ inviteId: expect.any(String), code: expect.stringMatching(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/), expiresAt: expect.any(String) });

    const listed = expectOk(await invites.listInvites());
    expect(listed[0]).toEqual({
      id: created.inviteId,
      invitedName: 'Bruno',
      createdBy: expect.any(String),
      createdAt: expect.any(String),
      expiresAt: expect.any(String),
      acceptedBy: null,
      acceptedAt: null,
      canceledBy: null,
      canceledAt: null,
    });

    const bruno = new SupabaseInviteRepository((await signedInClient('bruno')).client);
    const context = expectOk(
      await bruno.acceptInvite({ code: created.code.toLowerCase(), displayName: 'Bruno', avatarColor: 'forest' }),
    );
    expect(context).toMatchObject({ profile: { kind: 'guardian', displayName: 'Bruno' }, family: { id: familyId } });
  });

  it('a wrong code is a RuleError invalid_code, and the failed attempt stays written', async () => {
    const { client, userId } = await signedInClient('wrong');
    const repository = new SupabaseInviteRepository(client);
    expect(expectFail(await repository.acceptInvite({ code: 'ZZZZ-ZZZZ', displayName: 'X', avatarColor: 'gold' }))).toEqual({
      kind: 'rule',
      code: 'invalid_code',
    });
    expect(await failedAttempts(userId)).toBe(1);
  });

  it('too_many_attempts carries retryAfter, read by the core reader', async () => {
    const { client } = await signedInClient('blocked');
    const repository = new SupabaseInviteRepository(client);
    for (let index = 0; index < DEFAULT_RULES_CONFIG.inviteMaxFailedAttempts; index += 1) {
      await repository.acceptInvite({ code: 'ZZZZ-ZZZZ', displayName: 'X', avatarColor: 'gold' });
    }
    const error = expectFail(await repository.acceptInvite({ code: 'ZZZZ-ZZZZ', displayName: 'X', avatarColor: 'gold' }));
    expect(error).toMatchObject({ kind: 'rule', code: 'too_many_attempts' });
    const detail = error.kind === 'rule' ? readTooManyAttemptsDetail(error.detail) : undefined;
    expect(detail?.retryAfter).toMatch(/Z$/);
  });

  it('cancels an invite; canceling again is invalid_transition', async () => {
    const created = expectOk(await invites.createInvite('Primo'));
    const canceled = expectOk(await invites.cancelInvite(created.inviteId));
    expect(canceled).toMatchObject({ id: created.inviteId, invitedName: 'Primo', canceledAt: expect.any(String) });
    expect(canceled).not.toHaveProperty('codeHash');
    expect(expectFail(await invites.cancelInvite(created.inviteId))).toEqual({ kind: 'rule', code: 'invalid_transition' });
  });
});
