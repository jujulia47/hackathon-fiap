import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingState } from '@/components/ui/loading-state';
import { EditTaskScreen } from '@/features/tasks/components/task-form-screens';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.taskForm.editMetadataTitle };

// The task is read on the client (RTK Query); the id comes from the URL.
export default function EditTaskPage() {
  return (
    <Suspense fallback={<LoadingState label={messages.taskForm.loading} lines={6} />}>
      <EditTaskScreen />
    </Suspense>
  );
}
