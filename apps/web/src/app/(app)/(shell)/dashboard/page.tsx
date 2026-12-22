import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingState } from '@/components/ui/loading-state';
import { DashboardScreen } from '@/features/dashboard/components/dashboard-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.metadata.title };

// The child and the week live in the URL (useSearchParams), which only exists in the request:
// Suspense keeps the rest of the page prerendered.
export default function DashboardPage() {
  return (
    <Suspense fallback={<LoadingState label={messages.dashboard.loading} lines={6} />}>
      <DashboardScreen />
    </Suspense>
  );
}
