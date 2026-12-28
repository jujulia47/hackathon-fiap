// Composition for the phone: the repositories of the infrastructure on one Supabase client, with the
// session encrypted on the phone. Created on first use (never in the tests, which pass fakes).
import { fail, infrastructureError, isAuthError, ok, ruleError } from '@hackathon/core';
import {
  createSupabaseMobileClient,
  currentUserId,
  setSessionAutoRefresh,
  signInAnonymously,
  signOutHere,
  SupabaseCrystalRepository,
  SupabaseDeviceRepository,
  SupabaseFamilyRepository,
  SupabaseOccurrenceRepository,
  SupabaseTaskRepository,
} from '@hackathon/infrastructure';

import { sessionStorage } from '@/lib/auth/session-storage';
import { supabaseSettings } from '@/lib/env';
import type { Repositories } from '@/lib/repositories/repositories';

let repositories: Repositories | undefined;

export function getSupabaseRepositories(): Repositories {
  if (!repositories) {
    const client = createSupabaseMobileClient({ ...supabaseSettings(), storage: sessionStorage });
    repositories = {
      family: new SupabaseFamilyRepository(client),
      devices: new SupabaseDeviceRepository(client),
      tasks: new SupabaseTaskRepository(client),
      occurrences: new SupabaseOccurrenceRepository(client),
      crystals: new SupabaseCrystalRepository(client),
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
        signOut: () => signOutHere(client),
        setAutoRefresh: (active) => setSessionAutoRefresh(client, active),
      },
    };
  }
  return repositories;
}
