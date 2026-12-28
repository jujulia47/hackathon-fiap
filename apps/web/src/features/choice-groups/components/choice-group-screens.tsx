'use client';

import type { ChildMember, ChoiceGroup } from '@hackathon/core';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { PageTitle } from '@/components/page-title';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { ChoiceGroupForm } from '@/features/choice-groups/components/choice-group-form';
import { groupFormState, newChoiceGroupState } from '@/features/choice-groups/lib/choice-group-form-state';
import { useFamilyData } from '@/features/tasks/components/task-form-screens';
import { TASKS_PATH } from '@/lib/paths';
import { useListChoiceGroupsQuery, useListSkillsQuery, useListTasksQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.choiceGroups;

interface GroupFormLoaderProps {
  familyChildren: ChildMember[];
  child: ChildMember;
  timeZone: string;
  group?: ChoiceGroup;
}

/** Reads the family's tasks and the child's skills, then shows the form (new, or filled with the group). */
export function ChoiceGroupFormLoader({ familyChildren, child, timeZone, group }: GroupFormLoaderProps) {
  const tasks = useListTasksQuery({ childId: child.id });
  const skills = useListSkillsQuery({ mode: child.mode });
  // The form opens once with what was read; later reads (the channel) do not reset what is typed.
  const [initial, setInitial] = useState<ReturnType<typeof newChoiceGroupState> | null>(null);
  if (initial === null && tasks.data && skills.data) {
    setInitial(group ? groupFormState(group, tasks.data) : newChoiceGroupState(child.id));
  }

  if (tasks.isError || skills.isError) {
    return (
      <ErrorState
        title={text.loadError}
        description={messages.errors.infrastructure}
        onRetry={() => {
          void tasks.refetch();
          void skills.refetch();
        }}
      />
    );
  }
  if (!initial || !tasks.data || !skills.data) return <LoadingState label={text.loading} lines={6} />;
  return (
    <ChoiceGroupForm
      familyChildren={familyChildren}
      initial={initial}
      group={group}
      tasks={tasks.data}
      skills={skills.data}
      timeZone={timeZone}
      askChild={false}
    />
  );
}

/** /tasks/groups/[id]: the form filled with the group. A removed or unknown group says so. */
export function EditChoiceGroupScreen() {
  const { id } = useParams<{ id: string }>();
  const family = useFamilyData();
  const groups = useListChoiceGroupsQuery({ statuses: ['active'] }, { refetchOnMountOrArgChange: true });
  const group = groups.data?.find((item) => item.id === id);
  const child = family.children.find((item) => item.id === group?.childId);

  let content;
  if (family.loading || groups.isLoading) {
    content = <LoadingState label={text.loading} lines={6} />;
  } else if (family.failed || groups.isError) {
    content = (
      <ErrorState
        title={text.loadError}
        description={messages.errors.infrastructure}
        onRetry={() => {
          family.retry();
          void groups.refetch();
        }}
      />
    );
  } else if (!group || !child) {
    content = (
      <EmptyState
        icon="list"
        title={text.notFoundTitle}
        description={text.notFoundDescription}
        action={<ButtonLink href={TASKS_PATH}>{text.backToTasks}</ButtonLink>}
      />
    );
  } else {
    content = <ChoiceGroupFormLoader key={group.id} familyChildren={family.children} child={child} timeZone={family.timeZone} group={group} />;
  }

  return (
    <>
      <PageTitle>{text.editTitle}</PageTitle>
      {content}
    </>
  );
}
