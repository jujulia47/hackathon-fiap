'use client';

import type { ChildMember } from '@hackathon/core';
import { ChildIcon } from '@/components/icons';
import { PageTitle } from '@/components/page-title';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { ChildSummary } from '@/features/family/components/child-summary';
import { useFamilyToday } from '@/features/family/hooks/use-family-today';
import { useMyContext } from '@/features/family/hooks/use-my-context';
import { childPath, NEW_CHILD_PATH } from '@/features/family/paths';
import { DEFAULT_TIMEZONE } from '@/features/family/timezones';
import { useListMembersQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.children;

/** /children: the family's children in cards, each one a link to the child's profile. */
export function ChildrenList() {
  const context = useMyContext();
  const members = useListMembersQuery();
  const today = useFamilyToday(context.data?.family.timezone ?? DEFAULT_TIMEZONE);
  const children = members.data?.filter((member): member is ChildMember => member.kind === 'child') ?? [];

  let content;
  if (members.isLoading || context.isLoading) {
    content = <LoadingState label={text.loading} lines={3} />;
  } else if (members.isError || context.isError) {
    content = (
      <ErrorState
        title={text.loadError}
        description={messages.errors.infrastructure}
        onRetry={() => {
          void members.refetch();
          void context.refetch();
        }}
      />
    );
  } else if (children.length === 0) {
    content = (
      <EmptyState
        icon={<ChildIcon />}
        title={text.emptyTitle}
        description={text.emptyDescription}
        action={<ButtonLink href={NEW_CHILD_PATH}>{text.add}</ButtonLink>}
      />
    );
  } else {
    content = (
      <ul className="grid gap-4 md:grid-cols-2">
        {children.map((child) => (
          <li key={child.id} className="flex">
            <Card variant="interactive" href={childPath(child.id)} title={child.displayName} className="flex-1">
              <ChildSummary child={child} today={today} />
            </Card>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>{text.title}</PageTitle>
        {children.length > 0 ? <ButtonLink href={NEW_CHILD_PATH}>{text.add}</ButtonLink> : null}
      </div>
      {content}
    </>
  );
}
