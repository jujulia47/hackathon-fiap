'use client';

import { ErrorState } from '@/components/ui/error-state';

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

/** Content of the error boundaries: the ErrorState as the page, with focus on its title. */
export function ErrorScreen({ title, description, error, retry }: ErrorScreenProps) {
  return (
    <main className="mx-auto flex w-full max-w-content-narrow flex-col gap-6 p-6">
      <ErrorState
        title={title}
        description={description}
        headingLevel={1}
        onRetry={() => retryOrReload(retry)}
        code={errorDigest(error)}
        focusOnMount
      />
    </main>
  );
}
