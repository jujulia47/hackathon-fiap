'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from '@/components/ui/class-names';
import { Heading, type HeadingLevel } from '@/components/ui/heading';

// Set before navigating after a save: the next screen's title takes the focus when it appears, so
// screen reader and keyboard users start reading the new screen from its top.
let focusRequested = false;
// False until the first title of this page load appeared. On a fresh load the focus stays at the
// start of the document, so the first Tab still reaches "Pular para o conteúdo".
let shownBefore = false;

/**
 * The focus was lost: on the page body, or on an element that is no longer shown. Following a link
 * inside <main> hides the screen it was on (Cache Components keeps it mounted but hidden), and the
 * focus would go with it.
 */
function focusLost(): boolean {
  const active = document.activeElement;
  if (!active || active === document.body) return true;
  return typeof active.checkVisibility === 'function' && !active.checkVisibility();
}

/** Asks the next PageTitle that mounts to take the focus. Call it right before router.push. */
export function requestTitleFocus() {
  focusRequested = true;
}

const SIZE_CLASSES = { xl: 'text-title-xl', lg: 'text-title-lg' } as const;

export interface PageTitleProps {
  children: ReactNode;
  level?: HeadingLevel;
  /** xl (default): the screens of the app. lg: the narrow pages, such as the login. */
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
  id?: string;
}

/**
 * The screen's title (h1 by default). It can receive focus from script, without a ring: when asked
 * (requestTitleFocus), or after a navigation that left the focus on nothing visible.
 */
export function PageTitle({ children, level = 1, size = 'xl', className, id }: PageTitleProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  // Runs each time the screen is shown: on mount, and again when a hidden screen comes back.
  useEffect(() => {
    const afterNavigation = shownBefore;
    shownBefore = true;
    if (!focusRequested && !(afterNavigation && focusLost())) return;
    focusRequested = false;
    ref.current?.focus();
  }, []);
  return (
    <Heading ref={ref} id={id} level={level} tabIndex={-1} className={cx('font-display outline-none', SIZE_CLASSES[size], className)}>
      {children}
    </Heading>
  );
}
