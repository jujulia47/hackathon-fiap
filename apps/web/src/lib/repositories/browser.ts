// Composition for Client Components: the repositories the RTK Query api calls, on the browser
// Supabase client. Created on first use, in the browser only (queries never run on the server).
import type {
  ConfirmationRepository,
  DeviceRepository,
  FamilyRepository,
  InviteRepository,
  OccurrenceRepository,
  TaskRepository,
} from '@hackathon/core';
import {
  createSupabaseBrowserClient,
  SupabaseDeviceRepository,
  SupabaseFamilyRepository,
  SupabaseInviteRepository,
  SupabaseOccurrenceRepository,
  SupabaseTaskRepository,
} from '@hackathon/infrastructure';
import { supabaseSettings } from '@/lib/auth/env';

export interface Repositories {
  family: FamilyRepository;
  invites: InviteRepository;
  tasks: TaskRepository;
  occurrences: OccurrenceRepository;
  /** The confirmation queue (B4-1): the same Supabase repository as the occurrences. */
  confirmations: ConfirmationRepository;
  devices: DeviceRepository;
}

let repositories: Repositories | undefined;

export function getBrowserRepositories(): Repositories {
  if (!repositories) {
    const client = createSupabaseBrowserClient(supabaseSettings());
    const occurrences = new SupabaseOccurrenceRepository(client);
    repositories = {
      family: new SupabaseFamilyRepository(client),
      invites: new SupabaseInviteRepository(client),
      tasks: new SupabaseTaskRepository(client),
      occurrences,
      confirmations: occurrences,
      devices: new SupabaseDeviceRepository(client),
    };
  }
  return repositories;
}
