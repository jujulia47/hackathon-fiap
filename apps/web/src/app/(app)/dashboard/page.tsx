import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingState } from '@/components/ui/loading-state';
import { Dashboard } from '@/features/dashboard/dashboard';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.metadata.title };

export default function DashboardPage() {
  return (
    // Reading the session uses cookies: it stays inside Suspense (Cache Components).
    <Suspense
      fallback={<LoadingState label={messages.dashboard.loading} className="mx-auto w-full max-w-content-wide p-8" />}
    >
      <Dashboard />
    </Suspense>
  );
}
