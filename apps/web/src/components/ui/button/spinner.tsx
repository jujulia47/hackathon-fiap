import { cx } from '@/components/ui/class-names';

/**
 * Turning ring for "working on it": three quarters of a circle in the 2px stroke of the icons, one
 * turn per duration-spinner (800ms). Decorative: the text next to it says what is loading. Stops
 * under reduced motion.
 */
export function Spinner({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      data-testid="spinner"
      className={cx(className, 'shrink-0 animate-spinner reduced-motion:animate-none')}
    >
      <path d="M12 3a9 9 0 1 1-9 9" />
    </svg>
  );
}
