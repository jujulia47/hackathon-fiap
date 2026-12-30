'use client';

import type { ChildMember } from '@hackathon/core';
import { useParams } from 'next/navigation';
import { BackLink } from '@/features/family/components/back-link';
import { PageTitle } from '@/components/page-title';
import { Avatar } from '@/components/ui/avatar';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { CrystalsSection } from '@/features/crystals/components/crystals-section';
import { ChildPhoneSection } from '@/features/family/components/child-phone-section';
import { EditChildForm } from '@/features/family/components/edit-child-form';
import { SkillsSection } from '@/features/skills/components/skills-section';
import { useMyContext } from '@/hooks/use-my-context';
import { CHILDREN_PATH } from '@/lib/paths';
import { useListMembersQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.children;

/** /children/[id]: the child's profile, read from the family's members. */
export function ChildProfile() {
  const { id } = useParams<{ id: string }>();
  const context = useMyContext();
  const members = useListMembersQuery();
  const child = members.data?.find((member): member is ChildMember => member.kind === 'child' && member.id === id);

  let content;
  if (members.isLoading || context.isLoading) {
    content = <LoadingState label={messages.ui.loading} lines={4} />;
  } else if (members.isError || context.isError || !context.data) {
    content = (
      <ErrorState
        title={text.loadError}
        headingLevel={1}
        description={messages.errors.infrastructure}
        onRetry={() => {
          void members.refetch();
          void context.refetch();
        }}
      />
    );
  } else if (!child) {
    content = <ErrorState title={text.profile.notFoundTitle} headingLevel={1} description={text.profile.notFoundDescription} />;
  } else {
    content = (
      <>
        <div className="flex items-center gap-3">
          <Avatar name={child.displayName} color={child.avatarColor} decorative />
          <PageTitle>{text.profile.title(child.displayName)}</PageTitle>
        </div>
        <EditChildForm key={child.id} child={child} timeZone={context.data.family.timezone} />
        <SkillsSection key={`skills-${child.id}`} child={child} />
        <CrystalsSection key={`crystals-${child.id}`} child={child} timeZone={context.data.family.timezone} />
        <ChildPhoneSection key={`phone-${child.id}`} child={child} timeZone={context.data.family.timezone} />
      </>
    );
  }

  return (
    <>
      <BackLink href={CHILDREN_PATH}>{text.backToList}</BackLink>
      {content}
    </>
  );
}
