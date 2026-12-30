// Composition for Client Components: the repositories the RTK Query api calls, on the browser
// Supabase client. Created on first use, in the browser only (queries never run on the server).
import type {
  AlertRepository,
  ChoiceDayRepository,
  ChoiceGroupRepository,
  ConfirmationRepository,
  CrystalRepository,
  CorrectionRepository,
  PostponeRepository,
  SkillProgressRepository,
  DeviceRepository,
  FamilyLiveRepository,
  FamilyRepository,
  InviteRepository,
  OccurrenceRepository,
  TaskRepository,
} from '@hackathon/core';
import {
  createSupabaseBrowserClient,
  SupabaseAlertRepository,
  SupabaseChoiceGroupRepository,
  SupabaseCrystalRepository,
  SupabaseDeviceRepository,
  SupabaseFamilyLiveRepository,
  SupabaseFamilyRepository,
  SupabaseInviteRepository,
  SupabaseOccurrenceRepository,
  SupabaseSkillProgressRepository,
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
  /** Correcting an approval (B4-3): the same Supabase repository as the occurrences. */
  corrections: CorrectionRepository;
  /** "Mudar horário de hoje" (B4-5): the same Supabase repository as the occurrences. */
  postpones: PostponeRepository;
  devices: DeviceRepository;
  /** Choice groups (B4-4): the guardians' side, and the group days the week shows. */
  choiceGroups: ChoiceGroupRepository;
  choiceDays: ChoiceDayRepository;
  /** The alerts center (B4-2). */
  alerts: AlertRepository;
  /** The family's Realtime channel (B4-2, ADR-009). */
  live: FamilyLiveRepository;
  /** A child's balance, crystals on the way and statement (B4-7). */
  crystals: CrystalRepository;
  /** A child's skills, levels and footprint trail (B5-2). */
  skills: SkillProgressRepository;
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
      corrections: occurrences,
      postpones: occurrences,
      choiceGroups: new SupabaseChoiceGroupRepository(client),
      choiceDays: occurrences,
      devices: new SupabaseDeviceRepository(client),
      alerts: new SupabaseAlertRepository(client),
      live: new SupabaseFamilyLiveRepository(client),
      crystals: new SupabaseCrystalRepository(client),
      skills: new SupabaseSkillProgressRepository(client),
    };
  }
  return repositories;
}
