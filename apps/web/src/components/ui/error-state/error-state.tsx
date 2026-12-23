'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from '@/components/icons';
import { messages } from '@/messages/pt-BR';
import { Button } from '@/components/ui/button';
import { cx } from '@/components/ui/class-names';
import { Heading, type HeadingLevel } from '@/components/ui/heading';

export interface ErrorStateProps {
  title: string;
  description?: ReactNode;
  headingLevel?: HeadingLevel;
  /** Shows "Tentar de novo". */
  onRetry?: () => void;
  retryLabel?: string;
  /** Error code (the digest of a server error), the key to its line in the server log. */
  code?: string | null;
  /** Moves focus to the title when it appears, so screen readers announce the new screen. */
  focusOnMount?: boolean;
  className?: string;
}

/**
 * A screen or area that did not load (docs/design-system/components/ErrorState): what happened, what
 * to do and "Tentar de novo", centered. Error color only on the icon, in a state-art error-surface
 * circle; the rest in the normal colors.
 */
export function ErrorState({
  title,
  description,
  headingLevel = 2,
  onRetry,
  retryLabel = messages.ui.retry,
  code,
  focusOnMount = false,
  className,
}: ErrorStateProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusOnMount) headingRef.current?.focus();
  }, [focusOnMount]);

  return (
    <div className={cx('flex flex-col items-center gap-3 px-6 py-8 text-center', className)}>
      <span
        aria-hidden="true"
        className="flex size-state-art shrink-0 items-center justify-center rounded-pill bg-error-surface text-error"
      >
        <Icon name="alert" className="size-icon-lg" />
      </span>
      <Heading
        ref={headingRef}
        level={headingLevel}
        tabIndex={-1}
        className="font-display text-title-md focus-visible:outline-none"
      >
        {title}
      </Heading>
      {description ? <p className="max-w-content-narrow text-body text-ink-muted">{description}</p> : null}
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
      {code ? <p className="text-caption text-ink-muted">{messages.ui.errorCode(code)}</p> : null}
    </div>
  );
}
