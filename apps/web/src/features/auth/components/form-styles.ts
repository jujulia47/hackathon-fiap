// Class names shared by the auth forms, all built from Design System tokens.
// Not a generic component: the Design System components arrive in block 2.

export const fieldClass = 'flex flex-col gap-2';
export const labelClass = 'text-label text-ink';
export const hintClass = 'text-caption text-ink-muted';
export const errorClass = 'text-caption text-error';
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

// Field box: tap-target height, line-strong border, surface-card background, radius-sm corners.
// The 1px border is Tailwind's default width: the Design System has no border width token yet.
const fieldBox = 'min-h-tap-target rounded-sm border bg-surface-card';
const fieldBorder = (invalid: boolean) => (invalid ? 'border-error' : 'border-line-strong');

export const inputClass = (invalid: boolean) =>
  `${fieldBox} ${fieldBorder(invalid)} w-full px-3 text-body text-ink ${focusRing}`;

/**
 * Password: the box (relative, with the border) holds the input and the show/hide button.
 * The button is absolute on the right, as tall as the box's inner height (46px inside the 1px border)
 * and tap-target wide. The input reserves tap-target on the right so typed text never runs under the icon.
 */
export const passwordBoxClass = (invalid: boolean) =>
  `${fieldBox} ${fieldBorder(invalid)} relative flex ` +
  'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus';
export const passwordInputClass =
  'min-w-0 flex-1 rounded-sm bg-surface-card pl-3 pr-tap-target text-body text-ink focus-visible:outline-none';
// Icon-only toggle: ink-muted icon that turns ink on hover, centered in its area.
export const passwordToggleClass =
  'absolute inset-y-0 right-0 flex w-tap-target items-center justify-center rounded-sm ' +
  `text-ink-muted hover:text-ink ${focusRing}`;
export const submitClass =
  `min-h-tap-target rounded-md bg-primary px-4 text-label text-on-primary ${focusRing} disabled:opacity-60`;
export const linkClass = `text-primary-ink underline ${focusRing}`;
