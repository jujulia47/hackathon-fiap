import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearPendingInviteCode,
  readPendingInviteCode,
  savePendingInviteCode,
  subscribePendingInviteCode,
  takePendingInviteCode,
} from './pending-invite-code';

afterEach(() => sessionStorage.clear());

describe('pending invite code', () => {
  it('keeps the normalized code in sessionStorage', () => {
    savePendingInviteCode('abcd-2345');
    expect(readPendingInviteCode()).toBe('ABCD2345');
    expect(sessionStorage.length).toBe(1);
    expect(localStorage.length).toBe(0);
  });

  it('take reads it once and clears it', () => {
    savePendingInviteCode('ABCD2345');
    expect(takePendingInviteCode()).toBe('ABCD2345');
    expect(takePendingInviteCode()).toBeNull();
    expect(sessionStorage.length).toBe(0);
  });

  it('ignores an empty code and tells the subscribers about changes', () => {
    const listener = vi.fn();
    const unsubscribe = subscribePendingInviteCode(listener);
    savePendingInviteCode(' - ');
    expect(readPendingInviteCode()).toBeNull();
    expect(listener).not.toHaveBeenCalled();
    savePendingInviteCode('ABCD2345');
    clearPendingInviteCode();
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });
});
