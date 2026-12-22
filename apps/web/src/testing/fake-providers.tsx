'use client';

import { useState, type ReactNode } from 'react';
import { ToastProvider } from '@/components/ui/toast';
import { makeStore, StoreProvider } from '@/lib/store';
import { fakeRepositories, type FakeOptions } from '@/testing/fake-repositories';

/** The providers of the signed-in area, with fake repositories: for stories and tests. */
export function FakeProviders({ children, ...options }: FakeOptions & { children: ReactNode }) {
  // One set of repositories for the whole story: what a mutation adds, the next query lists.
  const [store] = useState(() => {
    const repositories = fakeRepositories(options);
    return makeStore(() => repositories);
  });
  return (
    <ToastProvider>
      <StoreProvider store={store}>{children}</StoreProvider>
    </ToastProvider>
  );
}
