import type {
  ChildDayRepository,
  ChoiceDayRepository,
  CrystalRepository,
  DeviceRepository,
  FamilyRepository,
  OccurrenceActionsRepository,
  OccurrenceLiveRepository,
  OccurrenceRepository,
  PostponeRepository,
  RepositoryResult,
  TaskRepository,
} from '@hackathon/core';

/** The session saved on this phone (an anonymous user, ADR-018). */
export interface PhoneSession {
  /** The user of the saved session; null without one; an infrastructure error offline. */
  userId(): RepositoryResult<string | null>;
  /** A new anonymous user. rate_limited comes as too_many_attempts (no detail). */
  signInAnonymously(): RepositoryResult<string>;
  /** Forgets the session on this phone. Never fails. */
  signOut(): Promise<void>;
  /** The token refresh runs only with the app in the foreground. */
  setAutoRefresh(active: boolean): void;
}

/** What the store and the screens call: the ports of the core plus the phone's session. */
export interface Repositories {
  family: FamilyRepository;
  devices: DeviceRepository;
  tasks: TaskRepository;
  /**
   * The day's occurrences, the child's actions on one, the choice groups' days (choose, order), postponing (B4-5) and
   * their changes in real time (ADR-009).
   */
  occurrences: OccurrenceRepository & ChildDayRepository & OccurrenceActionsRepository & OccurrenceLiveRepository & ChoiceDayRepository & PostponeRepository;
  /** The child's balance, crystals on the way and statement, live (B4-7). */
  crystals: CrystalRepository;
  session: PhoneSession;
}

export type GetRepositories = () => Repositories;
