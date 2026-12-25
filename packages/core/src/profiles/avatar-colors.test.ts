import { describe, expect, it } from 'vitest';
import { AVATAR_COLORS, firstFreeAvatarColor, isAvatarColor } from './avatar-colors';

describe('AVATAR_COLORS', () => {
  it('has the eight approved colors, without repeats', () => {
    expect(AVATAR_COLORS).toEqual(['terracotta', 'forest', 'gold', 'dusk', 'plum', 'teal', 'rose', 'slate']);
    expect(new Set(AVATAR_COLORS).size).toBe(AVATAR_COLORS.length);
  });

  it('isAvatarColor accepts only names of the palette', () => {
    expect(isAvatarColor('teal')).toBe(true);
    expect(isAvatarColor('primary')).toBe(false);
    expect(isAvatarColor('#b4532a')).toBe(false);
    expect(isAvatarColor(undefined)).toBe(false);
  });
});

describe('firstFreeAvatarColor', () => {
  it('starts with the first color of the palette when nobody uses one (new family, invite)', () => {
    expect(firstFreeAvatarColor()).toBe('terracotta');
    expect(firstFreeAvatarColor([])).toBe('terracotta');
  });

  it('skips the colors the family already uses, in the order of the palette', () => {
    expect(firstFreeAvatarColor(['terracotta'])).toBe('forest');
    expect(firstFreeAvatarColor(['forest', 'terracotta', 'dusk'])).toBe('gold');
  });

  it('ignores names outside the palette and missing colors', () => {
    expect(firstFreeAvatarColor(['primary', null, undefined, 'terracotta'])).toBe('forest');
  });

  it('falls back to the first color when every color is taken', () => {
    expect(firstFreeAvatarColor(AVATAR_COLORS)).toBe('terracotta');
  });
});
