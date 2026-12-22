import { describe, expect, it } from 'vitest';
import { formatInviteCode, inviteLink, normalizeInviteCode, readInviteCodeFromFragment } from './invite-code';

describe('invite code', () => {
  it('normalizes case, hyphens and spaces like the database', () => {
    expect(normalizeInviteCode('abcd-2345')).toBe('ABCD2345');
    expect(normalizeInviteCode(' ABCD 2345 ')).toBe('ABCD2345');
    expect(normalizeInviteCode('ab-cd\t23 45')).toBe('ABCD2345');
  });

  it('formats as XXXX-XXXX; another length is only normalized', () => {
    expect(formatInviteCode('abcd2345')).toBe('ABCD-2345');
    expect(formatInviteCode('ABCD-2345')).toBe('ABCD-2345');
    expect(formatInviteCode('abc')).toBe('ABC');
  });

  it('builds the link with the code after #, without the hyphen', () => {
    expect(inviteLink('https://app.example', 'ABCD-2345')).toBe('https://app.example/invite#code=ABCD2345');
    expect(inviteLink('http://127.0.0.1:3100/', 'abcd 2345')).toBe('http://127.0.0.1:3100/invite#code=ABCD2345');
  });

  it('reads the code back from the fragment', () => {
    expect(readInviteCodeFromFragment('#code=ABCD2345')).toBe('ABCD2345');
    expect(readInviteCodeFromFragment('code=abcd-2345')).toBe('ABCD2345');
    expect(readInviteCodeFromFragment(new URL(inviteLink('https://a.example', 'ABCD-2345')).hash)).toBe('ABCD2345');
  });

  it('returns null without a code', () => {
    expect(readInviteCodeFromFragment('')).toBeNull();
    expect(readInviteCodeFromFragment('#')).toBeNull();
    expect(readInviteCodeFromFragment('#code=')).toBeNull();
    expect(readInviteCodeFromFragment('#other=1')).toBeNull();
  });
});
