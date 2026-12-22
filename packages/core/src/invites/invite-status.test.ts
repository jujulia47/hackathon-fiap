import { describe, expect, it } from 'vitest';
import { inviteStatus } from './invite-status';

const now = new Date('2026-12-21T12:00:00Z');
const open = { acceptedAt: null, canceledAt: null, expiresAt: '2026-12-22T12:00:00Z' };

describe('inviteStatus', () => {
  it('active until it expires', () => {
    expect(inviteStatus(open, now)).toBe('active');
    expect(inviteStatus({ ...open, expiresAt: '2026-12-21T12:00:00Z' }, now)).toBe('expired');
  });

  it('accepted and canceled win over expired', () => {
    const past = '2026-12-20T00:00:00Z';
    expect(inviteStatus({ ...open, expiresAt: past, acceptedAt: past }, now)).toBe('accepted');
    expect(inviteStatus({ ...open, expiresAt: past, canceledAt: past }, now)).toBe('canceled');
  });
});
