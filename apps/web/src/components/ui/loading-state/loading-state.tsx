import { messages } from '@/messages/pt-BR';
import { Spinner } from '@/components/ui/button/spinner';
import { cx } from '@/components/ui/class-names';

export interface LoadingStateProps {
  /**
   * skeleton: surface-sunken blocks in the shape of the content, with a slow glow; indicator: a
   * turning spinner and the text, for short whole screens.
   */
  variant?: 'skeleton' | 'indicator';
  /** What is loading ("Carregando tarefas"). Read by screen readers; shown by the indicator. */
  label?: string;
  /** Number of skeleton lines. */
  lines?: number;
  className?: string;
}

// Widths of the skeleton lines, repeating: a block of text, not a solid box.
const LINE_WIDTHS = ['w-full', 'w-5/6', 'w-2/3'] as const;

/**
 * Loading (docs/design-system/components/Loading). aria-busy marks the area and the status text is
 * what screen readers hear. The skeleton's glow crosses each block once per duration-shimmer (1.6s);
 * the spinner turns once per duration-spinner (800ms). Under reduced motion both stop and the text stays.
 */
export function LoadingState({ variant = 'skeleton', label = messages.ui.loading, lines = 3, className }: LoadingStateProps) {
  if (variant === 'indicator') {
    return (
      <div aria-busy="true" className={cx('flex flex-col items-center gap-3 px-6 py-8 text-ink-muted', className)}>
        <Spinner className="size-icon-lg" />
        <p role="status" className="text-body">
          {label}
        </p>
      </div>
    );
  }
  return (
    <div aria-busy="true" className={cx('flex flex-col gap-3', className)}>
      <p role="status" className="sr-only">
        {label}
      </p>
      {Array.from({ length: lines }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          data-testid="skeleton-line"
          className={cx(
            'relative h-4 overflow-hidden rounded-sm bg-surface-sunken skeleton-shimmer reduced-motion:after:hidden',
            LINE_WIDTHS[index % LINE_WIDTHS.length],
          )}
        />
      ))}
    </div>
  );
}
