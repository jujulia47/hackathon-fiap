import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingState } from '@/components/ui/loading-state';
import { NewTaskScreen } from '@/features/tasks/components/task-form-screens';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.taskForm.newMetadataTitle };

// ?child= comes from the request (useSearchParams): Suspense keeps the rest prerendered.
export default function NewTaskPage() {
  return (
    <Suspense fallback={<LoadingState label={messages.ui.loading} lines={6} />}>
      <NewTaskScreen />
    </Suspense>
  );
}
