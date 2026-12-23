import type { ComponentProps } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { cx } from '@/components/ui/class-names';

/**
 * Surface and ink pairs of the Design System (the StatusBadge colors), the same tones as the mobile.
 * error is for system and form errors only, never for a task not done.
 */
export const BADGE_VARIANTS = ['neutral', 'muted', 'active', 'pending', 'help', 'success', 'outline', 'error'] as const;
export type BadgeVariant = (typeof BADGE_VARIANTS)[number];

// docs/design-system/components/StatusBadge (bundle.css, .ma-status--*). Outlines are inner edges
// (edge-*), so outlined and filled badges keep the same size. The others get surface-edge, a line
// edge only in the high contrast themes, where the surfaces match the page.
const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-sunken text-ink surface-edge',
  muted: 'bg-surface-sunken text-ink-muted surface-edge',
  active: 'bg-surface-card text-primary-ink edge-primary',
  pending: 'bg-gold-surface text-gold-ink surface-edge',
  help: 'bg-dusk-surface text-dusk-ink surface-edge',
  success: 'bg-forest-surface text-forest surface-edge',
  outline: 'text-ink-muted edge-line',
  error: 'bg-error-surface text-error surface-edge',
};

export interface BadgeProps extends Omit<ComponentProps<'span'>, 'children'> {
  variant?: BadgeVariant;
  /** Required: a badge is icon + text, never color alone. Drawn at icon-sm, decorative. */
  icon: IconName;
  children: string;
}

/** Small pill with an icon and a short bold text, for a state or a category. */
export function Badge({ variant = 'neutral', icon, className, children, ...rest }: BadgeProps) {
  return (
    <span
      {...rest}
      className={cx(
        'inline-flex items-center gap-1 rounded-pill px-2 py-1 text-caption font-bold whitespace-nowrap',
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      <Icon name={icon} className="size-icon-sm shrink-0" />
      {children}
    </span>
  );
}

export interface CountBadgeProps extends Omit<ComponentProps<'span'>, 'children'> {
  count: number;
}

/**
 * Small number in a primary pill (the spec's .ma-badge), as next to Alertas in the side menu. Shown
 * to the eye only: the text next to it says the number in words ("3 alertas não lidos").
 */
export function CountBadge({ count, className, ...rest }: CountBadgeProps) {
  return (
    <span
      aria-hidden="true"
      {...rest}
      className={cx(
        'inline-flex min-h-icon-md min-w-icon-md items-center justify-center rounded-pill bg-primary px-1 text-caption font-bold text-on-primary',
        className,
      )}
    >
      {count}
    </span>
  );
}
