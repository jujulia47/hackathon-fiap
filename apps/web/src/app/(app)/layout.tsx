import { Suspense, type ReactNode } from 'react';
import { LoadingState } from '@/components/ui/loading-state';
import { StoreProvider } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

// The signed-in area: its client data (RTK Query) lives in this store. The root layout already
// wraps it in the ToastProvider.
//
// Inside Suspense: creating a Redux store calls Math.random(), which Cache Components does not
// allow in a prerendered Client Component. Everything here depends on who is signed in, so it
// renders at request time anyway.
export default function SignedInLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingState label={messages.ui.loading} className="mx-auto w-full max-w-content-wide p-8" />}>
      <StoreProvider>{children}</StoreProvider>
    </Suspense>
  );
}
