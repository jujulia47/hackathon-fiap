import type { DeviceRepository, PairDeviceInput } from '@hackathon/core';
import { fail, ok } from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { requireFound, runQuery } from '../errors';
import { toMyContext } from '../family/family-mappers';
import { DEVICE_COLUMNS, PAIRING_CODE_COLUMNS, toCreatedPairingCode, toPairingStatus } from './device-mappers';

export class SupabaseDeviceRepository implements DeviceRepository {
  constructor(private readonly client: DatabaseClient) {}

  createPairingCode(childId: string) {
    return runQuery(() => this.client.rpc('create_pairing_code', { child_id: childId }), toCreatedPairingCode);
  }

  /** Two reads, by the RLS of a guardian: the active device, and the code still open. */
  async getPairingStatus(childId: string) {
    const device = await runQuery(
      () =>
        this.client
          .from('devices')
          .select(DEVICE_COLUMNS)
          .eq('child_id', childId)
          .is('revoked_at', null)
          .maybeSingle(),
      (row) => row,
    );
    if (!device.ok) return device;
    const code = await runQuery(
      () =>
        this.client
          .from('pairing_codes')
          .select(PAIRING_CODE_COLUMNS)
          .eq('child_id', childId)
          .is('used_at', null)
          .gt('expires_at', new Date().toISOString())
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      (row) => row,
    );
    if (!code.ok) return fail(code.error);
    return ok(toPairingStatus(device.value, code.value));
  }

  revokeDevice(childId: string) {
    return runQuery(
      () => this.client.rpc('revoke_device', { child_id: childId }),
      () => undefined,
    );
  }

  /** invalid_code arrives as an HTTP 400 with the rule error body; the translator handles it. */
  pairDevice({ code, platform }: PairDeviceInput) {
    return requireFound(runQuery(() => this.client.rpc('pair_device', { code, platform }), toMyContext));
  }

  touchDevice() {
    return runQuery(
      () => this.client.rpc('touch_device'),
      () => undefined,
    );
  }
}
