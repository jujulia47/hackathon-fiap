import type { ComponentProps, ReactElement } from 'react';
import { cx } from '@/components/ui/class-names';

export const BADGE_VARIANTS = ['neutral', 'info', 'success', 'warning', 'error'] as const;
export type BadgeVariant = (typeof BADGE_VARIANTS)[number];

// Each variant is a surface + ink pair of the Design System. Never the only signal: text and icon
// always go with the color.
const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-sunken text-ink',
  info: 'bg-dusk-surface text-dusk-ink',
  success: 'bg-forest-surface text-forest',
  warning: 'bg-gold-surface text-gold-ink',
  error: 'bg-error-surface text-error',
};

export interface BadgeProps extends Omit<ComponentProps<'span'>, 'children'> {
  variant?: BadgeVariant;
  /** Decorative icon (size-icon-sm). Required: a badge is text + icon, never color alone. */
  icon: ReactElement;
  children: string;
}

/** Small label with an icon, for a state or a category. */
export function Badge({ variant = 'neutral', icon, className, children, ...rest }: BadgeProps) {
  return (
    <span
      {...rest}
      className={cx(
        'inline-flex items-center gap-1 rounded-pill px-2 py-1 text-caption surface-edge',
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      <span aria-hidden="true" className="inline-flex shrink-0">
        {icon}
      </span>
      {children}
    </span>
  );
}
