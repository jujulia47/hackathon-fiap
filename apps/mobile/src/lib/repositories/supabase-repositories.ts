// Composition for the phone: the repositories of the infrastructure on one Supabase client, with the
// session encrypted on the phone. Created on first use (never in the tests, which pass fakes).
import { fail, infrastructureError, isAuthError, ok, ruleError, type AuthErrorCode } from '@hackathon/core';
import {
  checkPassword,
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
  SupabaseTaskRepository,
} from '@hackathon/infrastructure';

import { createChildModeStore } from '@/lib/auth/child-mode-storage';
import { sessionStorage } from '@/lib/auth/session-storage';
import { supabaseSettings } from '@/lib/env';
import type { Repositories } from '@/lib/repositories/repositories';

let repositories: Repositories | undefined;

export function getSupabaseRepositories(): Repositories {
  if (!repositories) {
    const settings = supabaseSettings();
    const client = createSupabaseMobileClient({ ...settings, storage: sessionStorage });
    const childMode = createChildModeStore();
    repositories = {
      family: new SupabaseFamilyRepository(client),
      devices: new SupabaseDeviceRepository(client),
      tasks: new SupabaseTaskRepository(client),
      // In the child's mode (ADR-019) the child's actions go through act_as_child.
      occurrences: new SupabaseOccurrenceRepository(client, { actingChildId: childMode.current }),
      crystals: new SupabaseCrystalRepository(client),
      alerts: new SupabaseAlertRepository(client),
      live: new SupabaseFamilyLiveRepository(client),
      childMode,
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
    };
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
