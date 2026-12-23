import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { cx } from '@/components/ui/class-names';
import { Heading, type HeadingLevel } from '@/components/ui/heading';

export interface EmptyStateProps {
  /** Simple drawing in the surface-sunken circle; decorative. */
  icon: IconName;
  title: string;
  headingLevel?: HeadingLevel;
  /** What will show up here. */
  description?: ReactNode;
  /** One action to start, such as a Button or a ButtonLink. */
  action?: ReactNode;
  className?: string;
}

/**
 * An area with nothing yet, in a calm tone (docs/design-system/components/EmptyState): the icon in a
 * state-art (96px) surface-sunken circle, the title in title-md and one sentence in ink-muted.
 */
export function EmptyState({ icon, title, headingLevel = 2, description, action, className }: EmptyStateProps) {
  return (
    <div className={cx('flex flex-col items-center gap-3 px-6 py-8 text-center', className)}>
      <span
        aria-hidden="true"
        className="flex size-state-art shrink-0 items-center justify-center rounded-pill bg-surface-sunken text-ink-muted"
      >
        <Icon name={icon} className="size-icon-lg" />
      </span>
      <Heading level={headingLevel} className="font-display text-title-md">
        {title}
      </Heading>
      {description ? <p className="max-w-content-narrow text-body text-ink-muted">{description}</p> : null}
      {action}
    </div>
  );
}
