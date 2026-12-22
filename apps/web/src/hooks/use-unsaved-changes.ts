'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Where the person tried to go: a link of the app, back in the browser's history, or an action of the screen that drops the form. */
export type PendingLeave = { kind: 'link'; href: string } | { kind: 'back' } | { kind: 'action'; run: () => void };

/**
 * Asks before leaving a form with unsaved changes:
 * - closing or reloading the tab: the browser's own warning (beforeunload);
 * - a link of the app (the form's "Cancelar", the navigation): pending is set and the link waits;
 * - the browser's back button: a guard entry, pushed once the form has changes, catches the first
 *   back; pending is set and the guard is pushed again.
 * The screen shows a confirmation while pending is set, and calls leave() or stay().
 */
export function useUnsavedChanges(dirty: boolean) {
  const router = useRouter();
  const [pending, setPending] = useState<PendingLeave | null>(null);
  const guardPushed = useRef(false);
  // Set right before leaving on purpose, so the listeners still attached let it through.
  const leaving = useRef(false);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (leaving.current) return;
      event.preventDefault();
      // Older browsers need returnValue set to show the warning.
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (!dirty) return;
    // Capture on window runs before React's listener on the root, so the Link never sees the click.
    const holdLink = (event: MouseEvent) => {
      if (leaving.current || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(anchor instanceof HTMLAnchorElement) || anchor.hasAttribute('download')) return;
      if (anchor.target && anchor.target !== '_self') return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // A link to this same page (or only to an anchor in it) leaves nothing behind.
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      setPending({ kind: 'link', href: `${url.pathname}${url.search}${url.hash}` });
    };
    window.addEventListener('click', holdLink, true);
    return () => window.removeEventListener('click', holdLink, true);
  }, [dirty]);

  useEffect(() => {
    if (!dirty) return;
    if (!guardPushed.current) {
      // Same address and state: the App Router sees the same page, and back lands on it.
      window.history.pushState(window.history.state, '', window.location.href);
      guardPushed.current = true;
    }
    const holdBack = () => {
      if (leaving.current) return;
      window.history.pushState(window.history.state, '', window.location.href);
      setPending({ kind: 'back' });
    };
    window.addEventListener('popstate', holdBack);
    return () => window.removeEventListener('popstate', holdBack);
  }, [dirty]);

  /** Goes to an address of the app without asking: after saving, or after the person confirmed. */
  const leaveTo = useCallback(
    (href: string) => {
      leaving.current = true;
      setPending(null);
      // The guard entry has the form's address: replace it, so back from there does not stop twice.
      if (guardPushed.current) router.replace(href);
      else router.push(href);
    },
    [router],
  );

  const leave = useCallback(() => {
    if (!pending) return;
    if (pending.kind === 'action') {
      setPending(null);
      pending.run();
      return;
    }
    if (pending.kind === 'link') {
      leaveTo(pending.href);
      return;
    }
    leaving.current = true;
    setPending(null);
    // [previous page, form, guard]: two steps back is where the person wanted to go.
    window.history.go(-2);
  }, [pending, leaveTo]);

  const stay = useCallback(() => setPending(null), []);

  /** Runs an action that drops the form (such as "Trocar"), asking first when there are changes. */
  const ask = useCallback(
    (run: () => void) => {
      if (dirty) setPending({ kind: 'action', run });
      else run();
    },
    [dirty],
  );

  return { pending, leave, stay, leaveTo, ask };
}
