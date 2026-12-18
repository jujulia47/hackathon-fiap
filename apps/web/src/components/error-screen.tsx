'use client';

import { useEffect, useRef } from 'react';
import { primaryButtonClass } from '@/components/interactive-styles';
import { messages } from '@/messages/pt-BR';

const text = messages.errorScreen;

// A second click within this window means retry() did not help: reload the whole page instead.
const RELOAD_WINDOW_MS = 30_000;
// Module scope: it survives the error screen remounting after a failed retry, and a reload clears it.
let lastRetryAt = 0;

function retryOrReload(retry: () => void) {
  const now = Date.now();
  if (now - lastRetryAt < RELOAD_WINDOW_MS) {
    window.location.reload();
    return;
  }
  lastRetryAt = now;
  retry();
}

/** Digest of an error forwarded from the server: the key to its line in the server log. */
export function errorDigest(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('digest' in error)) return null;
  return typeof error.digest === 'string' && error.digest ? error.digest : null;
}

interface ErrorScreenProps {
  title: string;
  description: string;
  error: unknown;
  retry: () => void;
}

/** Content of the error boundaries: a calm message, a retry button and the error code. */
export function ErrorScreen({ title, description, error, retry }: ErrorScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const digest = errorDigest(error);

  // Moves focus to the title so screen readers announce the new screen.
  useEffect(() => headingRef.current?.focus(), []);

  return (
    // max-w-md: Tailwind's container scale, since the Design System has no layout width token yet.
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 p-6">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="font-display text-title-lg focus-visible:outline-none"
      >
        {title}
      </h1>
      <p className="text-body text-ink-muted">{description}</p>
      <button type="button" onClick={() => retryOrReload(retry)} className={primaryButtonClass}>
        {text.retry}
      </button>
      {digest && <p className="text-caption text-ink-muted">{text.code(digest)}</p>}
    </main>
  );
}
