// Class names for interactive elements used across features, all built from Design System tokens.
// Cursors live in globals.css; the reduced-motion variant and the duration-fast utility too.
// Buttons are the Button component (src/components/ui/button).

export const focusRing =
  'focus-visible:outline-thick focus-visible:outline-offset-thick focus-visible:outline-focus';

/** Text link: primary-ink, underlined, with a border-thick underline on hover. */
export const linkClass = `text-primary-ink underline hover:decoration-thick ${focusRing}`;
