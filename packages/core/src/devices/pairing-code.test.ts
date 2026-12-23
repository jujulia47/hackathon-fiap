import { describe, expect, it } from 'vitest';
import { formatPairingCode, isPairingCodeFormat, normalizePairingCode, pairingLink } from './pairing-code';

describe('pairing code', () => {
  it('normalizes spaces and hyphens away', () => {
    expect(normalizePairingCode(' 123 456 ')).toBe('123456');
    expect(normalizePairingCode('123-456')).toBe('123456');
  });

  it('accepts exactly 6 digits, after normalizing', () => {
    expect(isPairingCodeFormat('123456')).toBe(true);
    expect(isPairingCodeFormat('123 456')).toBe(true);
    expect(isPairingCodeFormat('000000')).toBe(true);
    expect(isPairingCodeFormat('12345')).toBe(false);
    expect(isPairingCodeFormat('1234567')).toBe(false);
    expect(isPairingCodeFormat('12a456')).toBe(false);
    expect(isPairingCodeFormat('')).toBe(false);
  });

  it('formats in two groups of 3; another shape is only normalized', () => {
    expect(formatPairingCode('123456')).toBe('123 456');
    expect(formatPairingCode('1234')).toBe('1234');
  });

  it('builds the QR link with the app scheme and the normalized digits', () => {
    expect(pairingLink('123456')).toBe('hackathonfiap://pair?code=123456');
    expect(pairingLink('123 456')).toBe('hackathonfiap://pair?code=123456');
    expect(pairingLink('012-345')).toBe('hackathonfiap://pair?code=012345');
  });
});
