// Class names for interactive elements used across features, all built from Design System tokens.
// Cursors live in globals.css; the reduced-motion variant and the duration-fast utility too.
// Buttons are the Button component (src/components/ui/button).

export const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

// decoration-2 is Tailwind's 2px underline thickness: the Design System has no stroke width token yet
// (same exception as the 1px field border).
/** Text link: primary-ink, underlined, with a thicker underline on hover. */
export const linkClass = `text-primary-ink underline hover:decoration-2 ${focusRing}`;
