// Animation exception: animate-spin is Tailwind's 1s turn. The Design System durations are for
// transitions (fast, base) and ambient motion (3s), none for a continuous spinner. Under reduced
// motion it stops, and the hidden "Carregando" text still tells the state.
export function Spinner({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      className={`${className} animate-spin reduced-motion:animate-none`}
    >
      <circle cx="12" cy="12" r="9" opacity={0.3} />
      <path d="M21 12a9 9 0 0 0-9-9" />
    </svg>
  );
}
