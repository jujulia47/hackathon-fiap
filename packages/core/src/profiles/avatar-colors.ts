// Palette of profile colors. profiles.avatar_color only accepts these names (a check in the
// database, compared with this list by a test), and the Design System has one pair of tokens per
// name: avatar-<color> for the background and on-avatar-<color> for the initials.
export const AVATAR_COLORS = ['terracotta', 'forest', 'gold', 'dusk', 'plum', 'teal', 'rose', 'slate'] as const;

export type AvatarColor = (typeof AVATAR_COLORS)[number];

export function isAvatarColor(value: unknown): value is AvatarColor {
  return typeof value === 'string' && (AVATAR_COLORS as readonly string[]).includes(value);
}
