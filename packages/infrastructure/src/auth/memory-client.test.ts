// Integration test against the local Supabase (B5-0, ADR-019): the parents' area on the child's
// paired phone. The child's client (its session in the phone's storage) and a memory-only client
// for the guardian live side by side: signing the guardian in and out never touches the child's
// session, its storage or the pairing, and nothing of the guardian's session is kept anywhere.
import { afterAll, describe, expect, it } from 'vitest';
import { SupabaseDeviceRepository } from '../supabase/devices/supabase-device-repository';
import { SupabaseFamilyRepository } from '../supabase/family/supabase-family-repository';
import { createSupabaseMemoryClient, createSupabaseMobileClient, type SessionStorage } from '../supabase/mobile-client';
import {
  birthMonthYearsAgo,
  cleanup,
  expectOk,
  password,
  publishableKey,
  signedInClient,
  trackFamily,
  trackUser,
  url,
} from '../supabase/test-support';
import { signInAnonymously } from './anonymous-session';
import { currentUserId, signOutHere } from './device-session';
import { SupabaseAuthRepository } from './supabase-auth-repository';

afterAll(cleanup);

/** The phone's storage, in memory, with every write counted. */
function phoneStorage(): SessionStorage & { snapshot: () => Record<string, string>; writes: () => number } {
  const items = new Map<string, string>();
  let writes = 0;
  return {
    getItem: async (key) => items.get(key) ?? null,
    setItem: async (key, value) => {
      writes += 1;
      items.set(key, value);
    },
    removeItem: async (key) => {
      writes += 1;
      items.delete(key);
    },
    snapshot: () => Object.fromEntries(items),
    writes: () => writes,
  };
}

describe('two clients on the child’s phone', () => {
  it('the guardian signs in and out on the memory client; the child’s session, storage and pairing stay', async () => {
    // Ana's family and Luísa, from Ana's own (web) session.
    const { client: web } = await signedInClient('parents-area');
    const family = new SupabaseFamilyRepository(web);
    const ana = expectOk(await family.createFamily({ familyName: 'Família Prado', displayName: 'Ana', avatarColor: 'teal' }));
    trackFamily(ana.family.id);
    const luisa = expectOk(await family.addChild({ displayName: 'Luísa', birthMonth: birthMonthYearsAgo(8), mode: 'child', avatarColor: 'forest' }));
    const { code } = expectOk(await new SupabaseDeviceRepository(web).createPairingCode(luisa.id));
    const { data: webUser } = await web.auth.getUser();
    const email = webUser.user!.email!;

    // Luísa's phone: anonymous, paired, its session in the phone's storage.
    const storage = phoneStorage();
    const child = createSupabaseMobileClient({ url, key: publishableKey, storage });
    const { userId: childUser } = await signInAnonymously(child);
    trackUser(childUser);
    expectOk(await new SupabaseDeviceRepository(child).pairDevice({ code, platform: 'android' }));
    const before = storage.snapshot();
    const writesBefore = storage.writes();

    // "Área dos pais": Ana signs in on a memory-only client beside it.
    const parent = createSupabaseMemoryClient({ url, key: publishableKey });
    expect(await currentUserId(parent)).toEqual({ ok: true, value: null });
    await new SupabaseAuthRepository(parent).signIn({ email, password });

    expect(await currentUserId(parent)).toEqual({ ok: true, value: webUser.user!.id });
    expect(await currentUserId(child)).toEqual({ ok: true, value: childUser });
    expect(expectOk(await new SupabaseFamilyRepository(parent).getMyContext())).toMatchObject({
      profile: { id: ana.profile.id, kind: 'guardian' },
      family: { id: ana.family.id },
    });
    expect(expectOk(await new SupabaseFamilyRepository(child).getMyContext())).toMatchObject({ profile: { id: luisa.id, kind: 'child' } });
    // The guardian reads as the guardian (the family's members); the phone's storage was not written.
    expect(expectOk(await new SupabaseFamilyRepository(parent).listMembers()).map((member) => member.id)).toContain(luisa.id);
    expect(storage.writes()).toBe(writesBefore);
    expect(storage.snapshot()).toEqual(before);

    // "Voltar para Luísa": only the memory client's session ends (scope local).
    await signOutHere(parent);
    expect(await currentUserId(parent)).toEqual({ ok: true, value: null });
    expect(await currentUserId(child)).toEqual({ ok: true, value: childUser });
    expect(expectOk(await new SupabaseFamilyRepository(child).getMyContext())).toMatchObject({ profile: { id: luisa.id, kind: 'child' } });
    expectOk(await new SupabaseDeviceRepository(child).touchDevice());
    expect(storage.snapshot()).toEqual(before);
    // Ana's other sessions (the web) were not signed out.
    expect(expectOk(await family.getMyContext())).toMatchObject({ profile: { id: ana.profile.id } });

    // The app opened again: a new memory client has nothing; the child's client reads its session back.
    expect(await currentUserId(createSupabaseMemoryClient({ url, key: publishableKey }))).toEqual({ ok: true, value: null });
    const reopened = createSupabaseMobileClient({ url, key: publishableKey, storage });
    expect(await currentUserId(reopened)).toEqual({ ok: true, value: childUser });

    for (const each of [child, parent, reopened]) await each.auth.stopAutoRefresh();
  });
});
