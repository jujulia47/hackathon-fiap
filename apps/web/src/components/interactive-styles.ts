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
  'group relative flex min-h-tap-target cursor-pointer items-center gap-2 border-thin border-line-strong bg-surface-card ' +
  'text-label text-ink hover:bg-surface-sunken ' +
  'has-checked:border-primary has-checked:bg-surface-sunken has-checked:edge-primary ' +
  'has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:bg-surface-card has-disabled:text-ink-muted ' +
  'has-focus-visible:outline-thick has-focus-visible:outline-offset-thick has-focus-visible:outline-focus';

/**
 * The box around the options of a choice group (AvatarColorPicker, ChoiceTiles, RadioGroup). With an
 * error, the whole group gets the 2px error border (as a text field does) and the options keep their
 * own look, so they stay readable; the message goes right below. It is also the container of the
 * choices-wide and choices-wider variants (globals.css), at the chips' text size, so the number of
 * columns follows the font scale.
 */
export const choiceGroupFrame = (invalid: boolean) =>
  invalid ? 'choices-container text-label rounded-md border-thick border-error p-2' : 'choices-container text-label';

/**
 * The name inside a choiceChip: never cut. A name that does not fit beside the icon goes to the next
 * line (basis auto) and breaks inside the word only if even a whole line is too narrow (min-w-0).
 */
export const choiceName = 'min-w-0 flex-auto wrap-break-word';

/** The check mark of a checked choiceChip: shown only while checked. */
export const choiceTick = 'hidden size-icon-sm shrink-0 text-primary-ink group-has-checked:block';
