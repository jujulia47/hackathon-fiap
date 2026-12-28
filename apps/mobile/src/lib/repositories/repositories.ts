import type {
  AlertRepository,
  AuthErrorCode,
  ChildDayRepository,
  ConfirmationRepository,
  ChoiceDayRepository,
  CrystalRepository,
  DeviceRepository,
  FamilyLiveRepository,
  FamilyRepository,
  OccurrenceActionsRepository,
  OccurrenceLiveRepository,
  OccurrenceRepository,
  PostponeRepository,
  RepositoryResult,
  SignInInput,
  TaskRepository,
} from '@hackathon/core';

/**
 * The session saved on this phone: a child's (an anonymous user paired with her, ADR-018) or a
 * guardian's (email and password, B4-8). Never both: one signs out before the other signs in.
 */
export interface PhoneSession {
  /** The user of the saved session; null without one; an infrastructure error offline. */
  userId(): RepositoryResult<string | null>;
  /** A new anonymous user. rate_limited comes as too_many_attempts (no detail). */
  signInAnonymously(): RepositoryResult<string>;
  /** The guardian's sign-in (Supabase Auth, the same account as the web). Null when it worked. */
  signInWithPassword(input: SignInInput): Promise<AuthErrorCode | null>;
  /**
   * The signed-in guardian's password again, to leave the child's mode (ADR-019). The phone's session
   * stays as it was. Null when it is right.
   */
  checkPassword(password: string): Promise<AuthErrorCode | null>;
  /** Forgets the session on this phone. Never fails. */
  signOut(): Promise<void>;
  /** The token refresh runs only with the app in the foreground. */
  setAutoRefresh(active: boolean): void;
}

/**
 * "Usar como [filho]" (ADR-019): which child the guardian's phone is being used as, kept on the phone
 * so the child's mode survives the app closing. The occurrences' repository reads it on every action.
 */
export interface ChildModeStore {
  /** Reads what the phone kept (at the start). */
  load(): Promise<string | null>;
  /** null: back to the guardian. */
  set(childId: string | null): Promise<void>;
}

/** What the store and the screens call: the ports of the core plus the phone's session. */
export interface Repositories {
  family: FamilyRepository;
  devices: DeviceRepository;
  tasks: TaskRepository;
  /**
   * The day's occurrences, the child's actions on one, the choice groups' days (choose, order), postponing (B4-5),
   * their changes in real time (ADR-009) and, for a guardian (B4-8), the confirmation queue.
   */
  occurrences: OccurrenceRepository &
    ChildDayRepository &
    OccurrenceActionsRepository &
    OccurrenceLiveRepository &
    ChoiceDayRepository &
    PostponeRepository &
    ConfirmationRepository;
  /** The guardian's alerts: help requests and "O que mudou" (B4-8, the same as the web's). */
  alerts: AlertRepository;
  /** The family's Realtime channel, for the guardian's area (B4-8, the web's channel). */
  live: FamilyLiveRepository;
  /** "Usar como [filho]" (B4-8, ADR-019). */
  childMode: ChildModeStore;
  /** The child's balance, crystals on the way and statement, live (B4-7). */
  crystals: CrystalRepository;
  session: PhoneSession;
}

export type GetRepositories = () => Repositories;
