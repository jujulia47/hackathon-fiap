// Palette of profile colors. profiles.avatar_color only accepts these names (a check in the
// database, compared with this list by a test), and the Design System has one pair of tokens per
// name: avatar-<color> for the background and on-avatar-<color> for the initials.
export const AVATAR_COLORS = ['terracotta', 'forest', 'gold', 'dusk', 'plum', 'teal', 'rose', 'slate'] as const;

export type AvatarColor = (typeof AVATAR_COLORS)[number];

export function isAvatarColor(value: unknown): value is AvatarColor {
  return typeof value === 'string' && (AVATAR_COLORS as readonly string[]).includes(value);
}

/**
 * The color a new profile starts with: the first of the palette that no member of the family uses
 * (compared as written in the database, so an unknown name never blocks a color). With every color
 * taken, the first of the palette. The person can still pick any other.
 */
export function firstFreeAvatarColor(usedColors: Iterable<string | null | undefined> = []): AvatarColor {
  const used = new Set(usedColors);
  return AVATAR_COLORS.find((color) => !used.has(color)) ?? AVATAR_COLORS[0];
}
