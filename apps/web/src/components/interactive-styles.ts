// Class names for interactive elements used across features, all built from Design System tokens.
// Cursors live in globals.css; the reduced-motion variant and the duration-fast utility too.
// Buttons are the Button component (src/components/ui/button).

export const focusRing =
  'focus-visible:outline-thick focus-visible:outline-offset-thick focus-visible:outline-focus';

/** Text link: primary-ink, underlined, with a border-thick underline on hover. */
export const linkClass = `text-primary-ink underline hover:decoration-thick ${focusRing}`;

/**
 * A native radio (or checkbox) drawn as a ChoiceChip of the Design System, on its <label>: line-strong
 * border on surface-card, surface-sunken on hover; checked: 2px primary border (border-thin plus a
 * primary inner edge), surface-sunken and a check mark (see choiceTick), not color alone. The input
 * itself is visually hidden (sr-only), so the focus ring goes on the label.
 */
export const choiceChip =
  'group flex min-h-tap-target cursor-pointer items-center gap-2 border-thin bg-surface-card ' +
  'text-label text-ink hover:bg-surface-sunken ' +
  'has-checked:border-primary has-checked:bg-surface-sunken has-checked:edge-primary ' +
  'has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:bg-surface-card has-disabled:text-ink-muted ' +
  'has-focus-visible:outline-thick has-focus-visible:outline-offset-thick has-focus-visible:outline-focus';

/**
 * The border color and padding of a choiceChip, kept apart so no two classes fight over a property:
 * error when the group is invalid, line-strong otherwise.
 */
export const choiceChipBorder = (invalid: boolean) => (invalid ? 'border-error' : 'border-line-strong');

/** The check mark of a checked choiceChip: shown only while checked. */
export const choiceTick = 'hidden size-icon-sm shrink-0 text-primary-ink group-has-checked:block';
