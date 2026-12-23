// Integration tests against the local Supabase: the guardian's side and the phone's side of the
// pairing, through the repository and signInAnonymously, as the apps will use them.
import { DEFAULT_RULES_CONFIG, readTooManyAttemptsDetail } from '@hackathon/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signInAnonymously } from '@hackathon/infrastructure';
import { SupabaseFamilyRepository } from '../family/supabase-family-repository';
import { birthMonthYearsAgo, cleanup, expectFail, expectOk, newPhoneClient, signedInClient, trackFamily, trackUser } from '../test-support';
import { SupabaseDeviceRepository } from './supabase-device-repository';

let guardian: SupabaseDeviceRepository;
let childId: string;

/** A new phone: an anonymous user, signed in, and its repository. */
async function newPhone() {
  const client = newPhoneClient();
  const { userId } = await signInAnonymously(client);
  trackUser(userId);
  return { userId, devices: new SupabaseDeviceRepository(client) };
}

beforeAll(async () => {
  const { client } = await signedInClient('pairing-guardian');
  const family = new SupabaseFamilyRepository(client);
  const context = expectOk(await family.createFamily({ familyName: 'Família Rocha', displayName: 'Ana', avatarColor: 'teal' }));
  trackFamily(context.family.id);
  const child = expectOk(
    await family.addChild({ displayName: 'Luísa', birthMonth: birthMonthYearsAgo(8), mode: 'child', avatarColor: 'forest' }),
  );
  childId = child.id;
  guardian = new SupabaseDeviceRepository(client);
});

afterAll(cleanup);

describe('SupabaseDeviceRepository', () => {
  it('signInAnonymously gives the phone its own anonymous user', async () => {
    const phone = await newPhone();
    expect(phone.userId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('the guardian creates a code, the phone pairs and becomes the child; the status shows the phone', async () => {
    expect(expectOk(await guardian.getPairingStatus(childId))).toEqual({ device: null, activeCode: null });

    const created = expectOk(await guardian.createPairingCode(childId));
    expect(created).toEqual({ code: expect.stringMatching(/^\d{6}$/), expiresAt: expect.any(String) });
    expect(expectOk(await guardian.getPairingStatus(childId))).toEqual({
      device: null,
      activeCode: { expiresAt: created.expiresAt },
    });

    const phone = await newPhone();
    const context = expectOk(await phone.devices.pairDevice({ code: created.code, platform: 'android' }));
    expect(context).toMatchObject({ profile: { id: childId, kind: 'child', displayName: 'Luísa' }, mode: 'child' });
    expectOk(await phone.devices.touchDevice());

    expect(expectOk(await guardian.getPairingStatus(childId))).toEqual({
      device: { platform: 'android', pairedAt: expect.any(String), lastSeenAt: expect.any(String) },
      activeCode: null,
    });
  });

  it('a wrong code is a RuleError invalid_code; a guardian cannot pair', async () => {
    const phone = await newPhone();
    expect(expectFail(await phone.devices.pairDevice({ code: '12a456', platform: 'ios' }))).toEqual({
      kind: 'rule',
      code: 'invalid_code',
    });
    const { code } = expectOk(await guardian.createPairingCode(childId));
    expect(expectFail(await guardian.pairDevice({ code, platform: 'web' }))).toEqual({
      kind: 'rule',
      code: 'not_allowed_for_actor',
    });
  });

  it('too_many_attempts carries retryAfter, read by the core reader', async () => {
    const phone = await newPhone();
    for (let index = 0; index < DEFAULT_RULES_CONFIG.pairingMaxFailedPerUser; index += 1) {
      await phone.devices.pairDevice({ code: 'wrong!', platform: 'android' });
    }
    const error = expectFail(await phone.devices.pairDevice({ code: 'wrong!', platform: 'android' }));
    expect(error).toMatchObject({ kind: 'rule', code: 'too_many_attempts' });
    const detail = error.kind === 'rule' ? readTooManyAttemptsDetail(error.detail) : undefined;
    expect(detail?.retryAfter).toMatch(/Z$/);
  });

  it('revokeDevice: the phone loses access (touchDevice is not_found); again is invalid_transition', async () => {
    const { code } = expectOk(await guardian.createPairingCode(childId));
    const phone = await newPhone();
    expectOk(await phone.devices.pairDevice({ code, platform: 'ios' }));

    expectOk(await guardian.revokeDevice(childId));
    expect(expectFail(await phone.devices.touchDevice())).toEqual({ kind: 'rule', code: 'not_found' });
    expect(expectOk(await guardian.getPairingStatus(childId)).device).toBeNull();
    expect(expectFail(await guardian.revokeDevice(childId))).toEqual({ kind: 'rule', code: 'invalid_transition' });
  });
});
