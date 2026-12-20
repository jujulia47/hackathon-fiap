import type { ComponentProps } from 'react';
import { cx } from '@/components/ui/class-names';

export const AVATAR_SIZES = ['sm', 'md'] as const;
export type AvatarSize = (typeof AVATAR_SIZES)[number];

/**
 * Provisional: the Design System has no avatar colors yet, so profiles.avatar_color names one of the
 * accent pairs that exist (background + text with at least 4.5:1). An unknown name falls back to
 * neutral. Replace with the avatar-* tokens once they exist.
 */
export const AVATAR_COLORS = {
  primary: 'bg-primary text-on-primary',
  forest: 'bg-forest text-on-forest',
  gold: 'bg-gold-surface text-gold-ink surface-edge',
  dusk: 'bg-dusk-surface text-dusk-ink surface-edge',
} as const;
export type AvatarColor = keyof typeof AVATAR_COLORS;

const NEUTRAL = 'bg-surface-sunken text-ink surface-edge';

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: 'size-control-sm text-caption',
  md: 'size-icon-lg text-label',
};

/** First letter of the first and of the last word, in capitals: "Ana Luiza Souza" -> "AS". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? '') : '';
  return `${first}${last}`.toLocaleUpperCase('pt-BR');
}

export interface AvatarProps extends Omit<ComponentProps<'span'>, 'children' | 'color'> {
  /** Full name: the accessible name of the avatar. */
  name: string;
  /** profiles.avatar_color. */
  color?: string;
  size?: AvatarSize;
  /** Hides the avatar from screen readers when the name is already said next to it. */
  decorative?: boolean;
}

/** Initials of the name on the profile's color. Screen readers read the full name. */
export function Avatar({ name, color, size = 'md', decorative = false, className, ...rest }: AvatarProps) {
  const colorClasses = color && color in AVATAR_COLORS ? AVATAR_COLORS[color as AvatarColor] : NEUTRAL;
  return (
    <span
      {...rest}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': name })}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-pill',
        SIZE_CLASSES[size],
        colorClasses,
        className,
      )}
    >
      <span aria-hidden="true">{initials(name)}</span>
    </span>
  );
}
