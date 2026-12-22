'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from '@/components/ui/class-names';
import { Heading, type HeadingLevel } from '@/components/ui/heading';

// Set before navigating after a save: the next screen's title takes the focus when it appears, so
// screen reader and keyboard users start reading the new screen from its top.
let focusRequested = false;

/** Asks the next PageTitle that mounts to take the focus. Call it right before router.push. */
export function requestTitleFocus() {
  focusRequested = true;
}

export interface PageTitleProps {
  children: ReactNode;
  level?: HeadingLevel;
  className?: string;
  id?: string;
}

/** The screen's title (h1 by default). It can receive focus from script, without a ring. */
export function PageTitle({ children, level = 1, className, id }: PageTitleProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!focusRequested) return;
    focusRequested = false;
    ref.current?.focus();
  }, []);
  return (
    <Heading ref={ref} id={id} level={level} tabIndex={-1} className={cx('font-display text-title-xl outline-none', className)}>
      {children}
    </Heading>
  );
}
