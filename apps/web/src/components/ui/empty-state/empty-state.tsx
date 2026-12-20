import type { ReactElement, ReactNode } from 'react';
import { cx } from '@/components/ui/class-names';
import { Heading, type HeadingLevel } from '@/components/ui/heading';

export interface EmptyStateProps {
  /** Decorative icon (size-icon-lg). */
  icon: ReactElement;
  title: string;
  headingLevel?: HeadingLevel;
  description?: ReactNode;
  /** One action, such as a Button or a ButtonLink. */
  action?: ReactNode;
  className?: string;
}

/** What a screen shows when there is nothing yet: icon, title, text and an optional action. */
export function EmptyState({ icon, title, headingLevel = 2, description, action, className }: EmptyStateProps) {
  return (
    <div className={cx('flex flex-col items-center gap-4 px-4 py-12 text-center', className)}>
      <span aria-hidden="true" className="flex rounded-pill bg-surface-sunken p-4 text-ink-muted">
        {icon}
      </span>
      <Heading level={headingLevel} className="font-display text-title-md">
        {title}
      </Heading>
      {description ? <p className="max-w-content-narrow text-body text-ink-muted">{description}</p> : null}
      {action}
    </div>
  );
}
