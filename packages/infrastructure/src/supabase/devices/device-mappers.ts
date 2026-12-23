// snake_case <-> camelCase for the child's phone and its pairing codes.
import type { CreatedPairingCode, DevicePlatform, PairedDevice, PairingStatus } from '@hackathon/core';
import type { Database, Json, Tables } from '../database.types';

// The core's list and the database enum are the same: a value missing on either side fails here.
type DbPlatform = Database['public']['Enums']['device_platform'];
const samePlatforms: [DbPlatform, DevicePlatform] extends [DevicePlatform, DbPlatform] ? true : never = true;
void samePlatforms;

/** The columns a guardian reads (never auth_user_id). */
export const DEVICE_COLUMNS = 'platform, paired_at, last_seen_at';
/** The columns of a code a guardian reads (never code_hash). */
export const PAIRING_CODE_COLUMNS = 'expires_at';

export type DeviceRow = Pick<Tables<'devices'>, 'platform' | 'paired_at' | 'last_seen_at'>;

export function toPairedDevice(row: DeviceRow): PairedDevice {
  return { platform: row.platform, pairedAt: row.paired_at, lastSeenAt: row.last_seen_at };
}

export function toPairingStatus(device: DeviceRow | null, code: { expires_at: string } | null): PairingStatus {
  return {
    device: device ? toPairedDevice(device) : null,
    activeCode: code ? { expiresAt: code.expires_at } : null,
  };
}

export function toCreatedPairingCode(json: Json): CreatedPairingCode {
  const { code, expires_at } = json as { code: string; expires_at: string };
  return { code, expiresAt: expires_at };
}
