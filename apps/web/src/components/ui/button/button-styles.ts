import { focusRing } from '@/components/interactive-styles';
import { cx } from '@/components/ui/class-names';

export const BUTTON_VARIANTS = ['primary', 'forest', 'secondary', 'ghost', 'help', 'danger'] as const;
export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];

export const BUTTON_SIZES = ['md', 'sm', 'lg'] as const;
export type ButtonSize = (typeof BUTTON_SIZES)[number];

// Hover only while the button can act. "Inactive" is disabled, or aria-disabled without aria-busy
// (a loading button keeps its colors: it is busy, not unavailable). Class names are written out in
// full: Tailwind only generates the classes it finds as whole words in the source.

// docs/design-system/components/Button (bundle.css, .ma-btn--*). Approved exceptions: primary and
// danger hover use primary-hover and danger-hover (the colors that hold contrast in high contrast).
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'border-transparent bg-primary text-on-primary not-disabled:not-aria-disabled:not-aria-busy:hover:bg-primary-hover',
  forest: 'border-transparent bg-forest text-on-forest',
  secondary: 'border-line-strong bg-surface-card text-ink not-disabled:not-aria-disabled:not-aria-busy:hover:bg-surface-sunken',
  ghost: 'border-transparent text-primary-ink not-disabled:not-aria-disabled:not-aria-busy:hover:bg-surface-sunken',
  help: 'border-dusk bg-dusk-surface text-dusk-ink',
  danger: 'border-error bg-surface-card text-error not-disabled:not-aria-disabled:not-aria-busy:hover:bg-danger-hover',
};

// Disabled (or aria-disabled and not loading): surface-sunken, ink-muted and a line border, never
// opacity; no press.
const disabledClasses =
  'disabled:border-line disabled:bg-surface-sunken disabled:text-ink-muted ' +
  'aria-disabled:not-aria-busy:border-line aria-disabled:not-aria-busy:bg-surface-sunken ' +
  'aria-disabled:not-aria-busy:text-ink-muted';

// In the high contrast themes the hover also draws an inner edge (hover-edge, border-thick there,
// 0px in light and dark), since the background alone changes little against those themes' 7:1 text.
const hoverEdge = 'not-disabled:not-aria-disabled:not-aria-busy:hover:hover-edge';

// md: tap-target (48). lg: tap-target-lg (56), the main action. sm (web only, dense lists): control-md
// (40) visible, with an invisible area above and below (before:, space-1 each side) so the touch area
// still reaches tap-target.
const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'min-h-tap-target min-w-tap-target gap-2 px-4',
  lg: 'min-h-tap-target-lg min-w-tap-target gap-2 px-6',
  sm: 'min-h-control-md min-w-control-md gap-2 px-3 before:absolute before:inset-x-0 before:-inset-y-1',
};

/** Icon size inside the button. */
export const ICON_SIZE: Record<ButtonSize, string> = { md: 'size-icon-md', lg: 'size-icon-md', sm: 'size-icon-sm' };

// Pressed: moves down 1px (border-thin), so it never depends on color alone. Short color transition;
// under reduced motion the durations are already 0 and the variant drops the transition too.
const pressFeedback =
  'transition duration-fast not-disabled:not-aria-disabled:not-aria-busy:active:translate-y-border-thin ' +
  'reduced-motion:transition-none';

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Takes the whole width. */
  block?: boolean;
  className?: string;
}

/** Classes of Button and ButtonLink, so a link looks exactly like a button. */
export function buttonClass({ variant = 'primary', size = 'md', block = false, className }: ButtonStyleOptions = {}) {
  return cx(
    'relative inline-flex items-center justify-center rounded-md border-thin text-label',
    VARIANT_CLASSES[variant],
    // No variant is underlined, ghost (the loose link) included: "link solto, sem sublinhado" (design
    // system README). A ButtonLink is an <a>, so the browser's underline is taken out here too.
    'no-underline',
    SIZE_CLASSES[size],
    block && 'w-full',
    hoverEdge,
    pressFeedback,
    focusRing,
    disabledClasses,
    'aria-busy:cursor-progress',
    className,
  );
}
