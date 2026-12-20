import { messages } from '@/messages/pt-BR';
import { cx } from '@/components/ui/class-names';

export interface LoadingStateProps {
  /** Read by screen readers. Defaults to "Carregando…". */
  label?: string;
  /** Number of skeleton lines. */
  lines?: number;
  className?: string;
}

// Widths of the skeleton lines, repeating: a block of text, not a solid box.
const LINE_WIDTHS = ['w-full', 'w-5/6', 'w-2/3'] as const;

/**
 * Skeleton while content loads. aria-busy marks the area; the status text is what screen readers
 * hear. Animation exception: animate-pulse is Tailwind's 2s pulse (no token for a loop), and it
 * stops under reduced motion.
 */
export function LoadingState({ label = messages.ui.loading, lines = 3, className }: LoadingStateProps) {
  return (
    <div aria-busy="true" className={cx('flex flex-col gap-3', className)}>
      <p role="status" className="sr-only">
        {label}
      </p>
      {Array.from({ length: lines }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className={cx(
            'h-4 animate-pulse rounded-sm bg-surface-sunken reduced-motion:animate-none',
            LINE_WIDTHS[index % LINE_WIDTHS.length],
          )}
        />
      ))}
    </div>
  );
}
