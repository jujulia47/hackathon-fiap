import { describe, expect, it } from 'vitest';
import { AVATAR_COLORS, isAvatarColor } from './avatar-colors';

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
