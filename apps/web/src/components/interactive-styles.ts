// Class names for interactive elements used across features, all built from Design System tokens.
// Cursors live in globals.css; the reduced-motion variant and the duration-fast utility too.

export const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

// Short color and scale transition. Under reduced motion the durations are already 0; the variant
// also drops the transition and the press scale.
const pressFeedback =
  'transition duration-fast enabled:active:scale-98 ' +
  'reduced-motion:transition-none reduced-motion:enabled:active:scale-none';

/** Primary button: primary background that turns primary-ink on hover and sinks slightly when pressed. */
export const primaryButtonClass =
  'min-h-tap-target rounded-md bg-primary px-4 text-label text-on-primary ' +
  `enabled:hover:bg-primary-ink ${pressFeedback} ${focusRing} disabled:opacity-60`;

// decoration-2 is Tailwind's 2px underline thickness: the Design System has no stroke width token yet
// (same exception as the 1px field border).
/** Text link: primary-ink, underlined, with a thicker underline on hover. */
export const linkClass = `text-primary-ink underline hover:decoration-2 ${focusRing}`;
