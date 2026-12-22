import { isAvatarColor, type AvatarColor } from '@hackathon/core';
import type { ComponentProps } from 'react';
import { cx } from '@/components/ui/class-names';

export const AVATAR_SIZES = ['sm', 'md'] as const;
export type AvatarSize = (typeof AVATAR_SIZES)[number];

/**
 * The avatar-* tokens, one per color of the palette in the core. Class names are written in full so
 * Tailwind generates them.
 */
const COLOR_CLASSES: Record<AvatarColor, string> = {
  terracotta: 'bg-avatar-terracotta text-on-avatar-terracotta',
  forest: 'bg-avatar-forest text-on-avatar-forest',
  gold: 'bg-avatar-gold text-on-avatar-gold',
  dusk: 'bg-avatar-dusk text-on-avatar-dusk',
  plum: 'bg-avatar-plum text-on-avatar-plum',
  teal: 'bg-avatar-teal text-on-avatar-teal',
  rose: 'bg-avatar-rose text-on-avatar-rose',
  slate: 'bg-avatar-slate text-on-avatar-slate',
};

// An unknown name (data written before the palette, a typo) still shows the initials.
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
  /** profiles.avatar_color: a name of AVATAR_COLORS in the core. */
  color?: string;
  size?: AvatarSize;
  /** Hides the avatar from screen readers when the name is already said next to it. */
  decorative?: boolean;
}

/** Initials of the name on the profile's color. Screen readers read the full name. */
export function Avatar({ name, color, size = 'md', decorative = false, className, ...rest }: AvatarProps) {
  const colorClasses = isAvatarColor(color) ? COLOR_CLASSES[color] : NEUTRAL;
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
