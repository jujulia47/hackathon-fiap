'use client';

import { PageTitle } from '@/components/page-title';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { useMyContext } from '@/features/family/hooks/use-my-context';
import { messages } from '@/messages/pt-BR';

const text = messages.dashboard;

/** The dashboard's greeting. The shell already checked that there is a family. */
export function DashboardHome() {
  const context = useMyContext();
  if (context.isLoading) return <LoadingState label={text.loading} />;
  if (context.isError || !context.data) {
    return <ErrorState title={messages.errors.infrastructure} headingLevel={1} onRetry={() => void context.refetch()} />;
  }
  return (
    <>
      <PageTitle>{text.greeting(context.data.profile.displayName)}</PageTitle>
      <p className="text-body">{text.description}</p>
    </>
  );
}
