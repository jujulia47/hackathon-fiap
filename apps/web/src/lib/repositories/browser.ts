// Composition for Client Components: the repositories the RTK Query api calls, on the browser
// Supabase client. Created on first use, in the browser only (queries never run on the server).
import type {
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
  devices: DeviceRepository;
}

let repositories: Repositories | undefined;

export function getBrowserRepositories(): Repositories {
  if (!repositories) {
    const client = createSupabaseBrowserClient(supabaseSettings());
    repositories = {
      family: new SupabaseFamilyRepository(client),
      invites: new SupabaseInviteRepository(client),
      tasks: new SupabaseTaskRepository(client),
      occurrences: new SupabaseOccurrenceRepository(client),
      devices: new SupabaseDeviceRepository(client),
    };
  }
  return repositories;
}
