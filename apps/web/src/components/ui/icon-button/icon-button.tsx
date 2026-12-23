'use client';

import type { ComponentProps, MouseEvent } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { focusRing } from '@/components/interactive-styles';
import { Spinner } from '@/components/ui/button/spinner';
import { cx } from '@/components/ui/class-names';

export const ICON_BUTTON_VARIANTS = ['secondary', 'ghost', 'round'] as const;
export type IconButtonVariant = (typeof ICON_BUTTON_VARIANTS)[number];

export interface IconButtonProps extends Omit<ComponentProps<'button'>, 'children' | 'aria-label'> {
  icon: IconName;
  /** Required: an icon alone needs a name in Portuguese ("Fechar", "Semana anterior"). Also the tooltip. */
  label: string;
  /** secondary: outline (default); ghost: no border, in bars and headers; round: floating actions. */
  variant?: IconButtonVariant;
  /** Busy: a spinner in place of the icon, aria-busy, clicks ignored. */
  loading?: boolean;
}

const VARIANT_CLASSES: Record<IconButtonVariant, string> = {
  secondary: 'rounded-md border-line-strong bg-surface-card',
  ghost: 'rounded-md border-transparent',
  round: 'rounded-pill border-line-strong bg-surface-card',
};

/**
 * Icon-only button (docs/design-system/components/IconButton), 48×48, the same as the mobile. Same
 * states as Button: hover surface-sunken, pressed moves down 1px, disabled surface-sunken with
 * ink-muted and a line border (never opacity), loading with a spinner.
 */
export function IconButton({
  icon,
  label,
  variant = 'secondary',
  loading = false,
  type = 'button',
  className,
  onClick,
  ...rest
}: IconButtonProps) {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      title={label}
      onClick={handleClick}
      aria-busy={loading || undefined}
      aria-disabled={loading || rest['aria-disabled'] || undefined}
      className={cx(
        'relative inline-flex size-tap-target shrink-0 items-center justify-center border-thin text-ink',
        VARIANT_CLASSES[variant],
        // Written out in full: Tailwind only generates class names it finds whole in the source.
        'not-disabled:not-aria-disabled:not-aria-busy:hover:bg-surface-sunken not-disabled:not-aria-disabled:not-aria-busy:hover:hover-edge',
        'transition duration-fast not-disabled:not-aria-disabled:not-aria-busy:active:translate-y-border-thin reduced-motion:transition-none',
        'disabled:border-line disabled:bg-surface-sunken disabled:text-ink-muted aria-busy:cursor-progress',
        focusRing,
        className,
      )}
    >
      {loading ? <Spinner className="size-icon-md" /> : <Icon name={icon} className="size-icon-md" />}
    </button>
  );
}
