import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingState } from '@/components/ui/loading-state';
import { TasksScreen } from '@/features/tasks/components/tasks-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.tasks.metadataTitle };

// The filters live in the URL (useSearchParams), which only exists in the request: Suspense keeps
// the rest of the page prerendered.
export default function TasksPage() {
  return (
    <Suspense fallback={<LoadingState label={messages.tasks.loading} lines={4} />}>
      <TasksScreen />
    </Suspense>
  );
}
