import { focusRing } from '@/components/interactive-styles';
import { cx } from '@/components/ui/class-names';

export const BUTTON_VARIANTS = ['primary', 'secondary', 'ghost', 'danger'] as const;
export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];

export const BUTTON_SIZES = ['md', 'sm'] as const;
export type ButtonSize = (typeof BUTTON_SIZES)[number];

// Hover and press only while the button can act: not disabled and not loading (aria-busy). Links
// have no :enabled, so the check is "not disabled" for both elements. Class names are written out
// in full: Tailwind only generates the classes it finds as whole words in the source.
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary not-disabled:not-aria-busy:hover:bg-primary-hover',
  secondary:
    'border-thin border-line-strong bg-surface-card text-ink not-disabled:not-aria-busy:hover:bg-surface-sunken',
  ghost: 'text-primary-ink not-disabled:not-aria-busy:hover:bg-surface-sunken',
  danger: 'border-thin border-error bg-surface-card text-error not-disabled:not-aria-busy:hover:bg-danger-hover',
};

// In the high contrast themes the hover also draws an inner edge (hover-edge, border-thick there,
// 0px in light and dark), since the background alone changes little against those themes' 7:1 text.
const hoverEdge = 'not-disabled:not-aria-busy:hover:hover-edge';

// md: tap-target tall. sm: control-sm visible, with an invisible area above and below (before:,
// space-2 each side: control-sm + 2 × space-2 = tap-target) so the touch area still reaches tap-target.
const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'min-h-tap-target min-w-tap-target gap-2 px-4',
  sm: 'min-h-control-sm min-w-tap-target gap-1 px-3 before:absolute before:inset-x-0 before:-inset-y-2',
};

export const SPINNER_SIZE: Record<ButtonSize, string> = { md: 'size-icon-md', sm: 'size-icon-sm' };

// Short color and scale transition. Under reduced motion the durations are already 0; the variant
// also drops the transition and the press scale.
const pressFeedback =
  'transition duration-fast not-disabled:not-aria-busy:active:scale-98 ' +
  'reduced-motion:transition-none reduced-motion:not-disabled:not-aria-busy:active:scale-none';

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

/** Classes of Button and ButtonLink, so a link looks exactly like a button. */
export function buttonClass({ variant = 'primary', size = 'md', className }: ButtonStyleOptions = {}) {
  return cx(
    'relative inline-flex items-center justify-center rounded-md text-label no-underline',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    hoverEdge,
    pressFeedback,
    focusRing,
    'disabled:opacity-disabled aria-busy:cursor-progress',
    className,
  );
}
