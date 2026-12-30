// Composition for the phone: the repositories of the infrastructure on the phone's Supabase client,
// with the session encrypted on the phone. Created on first use (never in the tests, which pass
// fakes). The parents' area on the child's paired phone (B5-0) gets its own client, in memory only,
// with its own repositories: the phone's client is never touched by it.
import { fail, infrastructureError, isAuthError, ok, ruleError, type AuthErrorCode } from '@hackathon/core';
import {
  checkPassword,
  createSupabaseMemoryClient,
  createSupabaseMobileClient,
  currentUserId,
  setSessionAutoRefresh,
  signInAnonymously,
  signOutHere,
  SupabaseAlertRepository,
  SupabaseAuthRepository,
  SupabaseCrystalRepository,
  SupabaseDeviceRepository,
  SupabaseFamilyLiveRepository,
  SupabaseFamilyRepository,
  SupabaseOccurrenceRepository,
  SupabaseSkillProgressRepository,
  SupabaseTaskRepository,
} from '@hackathon/infrastructure';

import { createChildModeStore, type CachedChildModeStore } from '@/lib/auth/child-mode-storage';
import { sessionStorage } from '@/lib/auth/session-storage';
import { supabaseSettings } from '@/lib/env';
import type { ParentsAreaPort, PhoneSession, Repositories } from '@/lib/repositories/repositories';

type Client = ReturnType<typeof createSupabaseMobileClient>;

let repositories: Repositories | undefined;

/** The ports of the core on one client. */
function repositoriesOn(
  client: Client,
  { childMode, session, parentsArea }: { childMode: CachedChildModeStore; session: PhoneSession; parentsArea: ParentsAreaPort },
): Repositories {
  return {
    family: new SupabaseFamilyRepository(client),
    devices: new SupabaseDeviceRepository(client),
    tasks: new SupabaseTaskRepository(client),
    // In the child's mode (ADR-019) the child's actions go through act_as_child.
    occurrences: new SupabaseOccurrenceRepository(client, { actingChildId: () => childMode.current() }),
    crystals: new SupabaseCrystalRepository(client),
    skills: new SupabaseSkillProgressRepository(client),
    alerts: new SupabaseAlertRepository(client),
    live: new SupabaseFamilyLiveRepository(client),
    childMode,
    session,
    parentsArea,
  };
}

/** The parents' area has no "Usar como" (the phone is already the child's): a store that is always empty. */
const NO_CHILD_MODE: CachedChildModeStore = {
  load: () => Promise.resolve(null),
  set: () => Promise.resolve(),
  current: () => null,
};

/**
 * "Área dos pais" (B5-0): each sign-in creates a new memory-only client. A failed sign-in leaves
 * nothing behind; end() signs out of that client only (scope local) and closes its channels.
 */
function parentsAreaPort(settings: { url: string; key: string }): ParentsAreaPort {
  return {
    signIn: async (input) => {
      const client = createSupabaseMemoryClient(settings);
      const code = await authCode(new SupabaseAuthRepository(client).signIn(input));
      if (code !== null) {
        await client.auth.stopAutoRefresh();
        return { ok: false, code };
      }
      const end = async () => {
        await client.removeAllChannels().catch(() => {});
        await client.auth.stopAutoRefresh();
        await signOutHere(client);
      };
      const session: PhoneSession = {
        userId: () => currentUserId(client),
        // Never on this client: it is the guardian's, for a while.
        signInAnonymously: () => Promise.resolve(fail(ruleError('not_allowed_for_actor'))),
        signInWithPassword: () => Promise.resolve('unknown'),
        checkPassword: () => Promise.resolve('unknown'),
        signOut: end,
        setAutoRefresh: (active) => setSessionAutoRefresh(client, active),
      };
      const nested: ParentsAreaPort = { signIn: () => Promise.resolve({ ok: false, code: 'unknown' }) };
      return { ok: true, session: { repositories: repositoriesOn(client, { childMode: NO_CHILD_MODE, session, parentsArea: nested }), end } };
    },
  };
}

export function getSupabaseRepositories(): Repositories {
  if (!repositories) {
    const settings = supabaseSettings();
    const client = createSupabaseMobileClient({ ...settings, storage: sessionStorage });
    repositories = repositoriesOn(client, {
      childMode: createChildModeStore(),
      parentsArea: parentsAreaPort(settings),
      session: {
        userId: () => currentUserId(client),
        signInAnonymously: async () => {
          try {
            return ok((await signInAnonymously(client)).userId);
          } catch (error) {
            // Too many anonymous users from this network in the hour (Supabase's limit per IP).
            if (isAuthError(error) && error.code === 'rate_limited') return fail(ruleError('too_many_attempts'));
            return fail(infrastructureError(error));
          }
        },
        signInWithPassword: (input) => authCode(new SupabaseAuthRepository(client).signIn(input)),
        checkPassword: (password) => authCode(checkPassword(client, settings, password)),
        signOut: () => signOutHere(client),
        setAutoRefresh: (active) => setSessionAutoRefresh(client, active),
      },
    });
  }
  return repositories;
}

/** null when the call worked; the AuthError's code otherwise (unknown for anything else). */
async function authCode(call: Promise<unknown>): Promise<AuthErrorCode | null> {
  try {
    await call;
    return null;
  } catch (error) {
    return isAuthError(error) ? error.code : 'unknown';
  }
}
