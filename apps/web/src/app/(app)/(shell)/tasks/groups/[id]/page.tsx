import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingState } from '@/components/ui/loading-state';
import { EditChoiceGroupScreen } from '@/features/choice-groups/components/choice-group-screens';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.choiceGroups.editMetadataTitle };

// The group is read on the client (RTK Query); the id comes from the URL.
export default function EditChoiceGroupPage() {
  return (
    <Suspense fallback={<LoadingState label={messages.choiceGroups.loading} lines={6} />}>
      <EditChoiceGroupScreen />
    </Suspense>
  );
}
