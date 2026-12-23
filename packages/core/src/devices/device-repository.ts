// Port for the child's phone (ADR-018): the guardian creates a one-time code, the phone (an
// anonymous user) pairs with it and becomes the child. The infrastructure package implements it
// with Supabase. Every method resolves to a Result.
import type { RepositoryResult } from '../errors/repository-errors';
import type { MyContext } from '../family/family-repository';

/** Same values as the device_platform enum of the database. */
export const DEVICE_PLATFORMS = ['android', 'ios', 'web'] as const;
export type DevicePlatform = (typeof DEVICE_PLATFORMS)[number];

/** Why a phone stopped being the child's. */
export const DEVICE_REVOKED_REASONS = ['replaced', 'guardian', 'inactive'] as const;
export type DeviceRevokedReason = (typeof DEVICE_REVOKED_REASONS)[number];

/** The code exists only in this answer: the database keeps its hash. */
export interface CreatedPairingCode {
  /** 6 digits, no separator (formatPairingCode shows it as "123 456"). */
  code: string;
  /** ISO date-time. */
  expiresAt: string;
}

/** The child's phone as the guardian sees it. Nothing that identifies the phone itself. */
export interface PairedDevice {
  platform: DevicePlatform;
  /** ISO date-times. lastSeenAt moves at most once every deviceTouchIntervalMinutes (rules). */
  pairedAt: string;
  lastSeenAt: string;
}

export interface PairingStatus {
  /** The active phone; null when none is paired. */
  device: PairedDevice | null;
  /** The code still waiting to be used, if any (never the code itself). */
  activeCode: { expiresAt: string } | null;
}

export interface PairDeviceInput {
  /** Spaces and hyphens do not matter. */
  code: string;
  platform: DevicePlatform;
}

export interface DeviceRepository {
  /** Guardian. Ends the child's previous code. not_found for a child of another family. */
  createPairingCode(childId: string): RepositoryResult<CreatedPairingCode>;
  /** Guardian: the child's active phone and active code. */
  getPairingStatus(childId: string): RepositoryResult<PairingStatus>;
  /** Guardian: disconnects the phone; it loses access on its next call. invalid_transition without one. */
  revokeDevice(childId: string): RepositoryResult<void>;
  /**
   * The phone, signed in as an anonymous user, becomes the child of the code: the new context.
   * invalid_code for a wrong, expired or used code; too_many_attempts (detail:
   * TooManyAttemptsDetail) after too many failures; not_allowed_for_actor for a user that is not
   * anonymous; invalid_transition for a phone that is already a child's.
   */
  pairDevice(input: PairDeviceInput): RepositoryResult<MyContext>;
  /** The phone, when the app opens. not_found when it is no longer the child's. */
  touchDevice(): RepositoryResult<void>;
}
