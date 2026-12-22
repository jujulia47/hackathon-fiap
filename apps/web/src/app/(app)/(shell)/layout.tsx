import { Suspense, type ReactNode } from 'react';
import { LoadingState } from '@/components/ui/loading-state';
import { GuardianShell } from '@/features/family/components/guardian-shell';
import { messages } from '@/messages/pt-BR';

// The screens of a guardian with a family, inside the AppShell. The shell reads the session, so it
// stays inside Suspense (Cache Components); the screens fetch their data on the client.
export default function ShellLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingState label={messages.ui.loading} className="mx-auto w-full max-w-content-wide p-8" />}>
      <GuardianShell>{children}</GuardianShell>
    </Suspense>
  );
}
