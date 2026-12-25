'use client';

import { useRouter } from 'next/navigation';
import { BackLink } from '@/features/family/components/back-link';
import { PageTitle, requestTitleFocus } from '@/components/page-title';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { AddChildForm } from '@/features/family/components/add-child-form';
import { useMyContext } from '@/hooks/use-my-context';
import { CHILDREN_PATH } from '@/lib/paths';
import { messages } from '@/messages/pt-BR';

const text = messages.children;

/** /children/new: the same form as the onboarding; after saving, back to the list. */
export function NewChildScreen() {
  const router = useRouter();
  const context = useMyContext();

  return (
    <>
      <BackLink href={CHILDREN_PATH}>{text.backToList}</BackLink>
      <PageTitle>{text.newTitle}</PageTitle>
      {context.isLoading ? (
        <LoadingState label={messages.ui.loading} />
      ) : context.isError || !context.data ? (
        <ErrorState title={messages.errors.infrastructure} onRetry={() => void context.refetch()} />
      ) : (
        <AddChildForm
          timeZone={context.data.family.timezone}
          onAdded={() => {
            requestTitleFocus();
            router.push(CHILDREN_PATH);
          }}
          // "Cancelar" beside "Adicionar filho": back to the list, after a confirmation if something was filled in.
          onCancel={() => {
            requestTitleFocus();
            router.push(CHILDREN_PATH);
          }}
        />
      )}
    </>
  );
}
