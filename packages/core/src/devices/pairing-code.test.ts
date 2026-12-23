import { describe, expect, it } from 'vitest';
import { formatPairingCode, isPairingCodeFormat, normalizePairingCode, pairingCodeFromLink, pairingLink } from './pairing-code';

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

  it('reads the code back from the link, and nothing from any other text', () => {
    expect(pairingCodeFromLink('hackathonfiap://pair?code=123456')).toBe('123456');
    expect(pairingCodeFromLink(pairingLink('012 345'))).toBe('012345');
    expect(pairingCodeFromLink('  HACKATHONFIAP://pair/?code=123%20456&from=web ')).toBe('123456');
    expect(pairingCodeFromLink('hackathonfiap://pair?other=1&code=123-456')).toBe('123456');
    // Another app, a website, plain text, the wrong path, a code of the wrong shape.
    expect(pairingCodeFromLink('otherapp://pair?code=123456')).toBeNull();
    expect(pairingCodeFromLink('https://example.com/pair?code=123456')).toBeNull();
    expect(pairingCodeFromLink('123456')).toBeNull();
    expect(pairingCodeFromLink('hackathonfiap://invite?code=123456')).toBeNull();
    expect(pairingCodeFromLink('hackathonfiap://pair?code=12345')).toBeNull();
    expect(pairingCodeFromLink('hackathonfiap://pair?code=%E0%A4%A')).toBeNull();
    expect(pairingCodeFromLink('hackathonfiap://pair')).toBeNull();
  });
});
