'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { AlertIcon } from '@/components/icons';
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

/** A calm error message, a retry button and the optional error code. */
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
    <div className={cx('flex flex-col gap-6', className)}>
      <div className="flex flex-col gap-2">
        <AlertIcon className="size-icon-lg text-error" />
        <Heading
          ref={headingRef}
          level={headingLevel}
          tabIndex={-1}
          className="font-display text-title-lg focus-visible:outline-none"
        >
          {title}
        </Heading>
        {description ? <p className="text-body text-ink-muted">{description}</p> : null}
      </div>
      {onRetry ? <Button onClick={onRetry}>{retryLabel}</Button> : null}
      {code ? <p className="text-caption text-ink-muted">{messages.ui.errorCode(code)}</p> : null}
    </div>
  );
}
