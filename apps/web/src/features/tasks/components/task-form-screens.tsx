'use client';

import type { ChildMember, TaskDetail } from '@hackathon/core';
import { useParams, useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { ChildIcon, ListIcon, SlashCircleIcon } from '@/components/icons';
import { PageTitle } from '@/components/page-title';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { defaultSkillOf } from '@/features/tasks/components/skills-section';
import { TaskForm } from '@/features/tasks/components/task-form';
import { describeSchedule } from '@/features/tasks/lib/describe-schedule';
import { newTaskState, taskStateOf } from '@/features/tasks/lib/task-form-state';
import { useFamilyToday } from '@/hooks/use-family-today';
import { useMyContext } from '@/hooks/use-my-context';
import { NEW_CHILD_PATH, TASKS_PATH } from '@/lib/paths';
import { asRepositoryError, useGetTaskQuery, useListMembersQuery, useListSkillsQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.taskForm;
const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

const isChild = (member: { kind: string }): member is ChildMember => member.kind === 'child';

/**
 * Cache Components keep a visited screen mounted but hidden. When this one is hidden (the guardian
 * left), the next visit starts a fresh form instead of showing the last draft.
 */
function useFreshFormOnReturn(onHide: () => void) {
  const [generation, setGeneration] = useState(0);
  useEffect(
    () => () => {
      onHide();
      setGeneration((value) => value + 1);
    },
    // Only on hide: onHide is the screen's own reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return { generation, restart: () => setGeneration((value) => value + 1) };
}

function useFamilyData() {
  const context = useMyContext();
  const members = useListMembersQuery();
  return {
    loading: context.isLoading || members.isLoading,
    failed: context.isError || members.isError || !context.data || !members.data,
    retry: () => {
      void context.refetch();
      void members.refetch();
    },
    children: members.data?.filter(isChild) ?? [],
    timeZone: context.data?.family.timezone ?? DEFAULT_TIMEZONE,
  };
}

/** /tasks/new: the form for a new task, on the child of ?child= when it is one of the family's. */
export function NewTaskScreen() {
  const childParam = useSearchParams().get('child');
  const family = useFamilyData();
  const { generation } = useFreshFormOnReturn(() => {});

  let content;
  if (family.loading) {
    content = <LoadingState label={messages.ui.loading} lines={6} />;
  } else if (family.failed) {
    content = <ErrorState title={messages.tasks.loadError} description={messages.errors.infrastructure} onRetry={family.retry} />;
  } else if (family.children.length === 0) {
    content = (
      <EmptyState
        icon={<ChildIcon />}
        title={messages.tasks.noChildrenTitle}
        description={messages.tasks.noChildrenDescription}
        action={<ButtonLink href={NEW_CHILD_PATH}>{messages.tasks.addChild}</ButtonLink>}
      />
    );
  } else {
    const fromLink = family.children.find((child) => child.id === childParam)?.id;
    // A family with one child has nothing to choose.
    const childId = fromLink ?? (family.children.length === 1 ? family.children[0]!.id : null);
    content = (
      <TaskForm
        key={`${generation}-${childId ?? ''}`}
        familyChildren={family.children}
        initial={newTaskState(childId)}
        timeZone={family.timeZone}
      />
    );
  }

  return (
    <>
      <PageTitle>{text.newTitle}</PageTitle>
      {content}
    </>
  );
}

/** /tasks/[id]: the same form, filled with the task; a canceled task is shown without the form. */
export function EditTaskScreen() {
  const { id } = useParams<{ id: string }>();
  const family = useFamilyData();
  // Read again on every visit: someone may have changed it since.
  const task = useGetTaskQuery(id, { refetchOnMountOrArgChange: true });
  const child = family.children.find((item) => item.id === task.data?.childId);
  const skills = useListSkillsQuery(child ? { mode: child.mode } : undefined, { skip: !child });
  // The version the form opened; it only changes by "Usar a versão atual" or a new visit.
  const [base, setBase] = useState<TaskDetail | null>(null);
  const { generation, restart } = useFreshFormOnReturn(() => setBase(null));

  if (base === null && task.data && !task.isFetching) setBase(task.data);

  const notFound = task.isError && asRepositoryError(task.error).kind === 'rule';
  const waitingSkills = child !== undefined && skills.isLoading;

  let content;
  let title: string = text.editFallbackTitle;
  if (notFound) {
    content = (
      <EmptyState
        icon={<ListIcon />}
        headingLevel={1}
        title={text.notFoundTitle}
        description={text.notFoundDescription}
        action={<ButtonLink href={TASKS_PATH}>{text.backToList}</ButtonLink>}
      />
    );
    return content;
  }
  if (family.loading || task.isLoading || !base || waitingSkills) {
    content = <LoadingState label={text.loading} lines={6} />;
  } else if (family.failed || task.isError) {
    content = (
      <ErrorState
        title={text.loadError}
        description={messages.errors.infrastructure}
        onRetry={() => {
          family.retry();
          void task.refetch();
        }}
      />
    );
  } else if (base.status === 'canceled') {
    title = base.title;
    content = <CanceledTask task={base} timeZone={family.timeZone} />;
  } else {
    title = text.editTitle(base.title);
    const defaultSkill = skills.data ? defaultSkillOf(skills.data, base.category) : undefined;
    content = (
      <TaskForm
        key={`${generation}-${base.version}`}
        familyChildren={family.children}
        task={base}
        initial={taskStateOf(base, defaultSkill?.id)}
        timeZone={family.timeZone}
        onUseCurrent={(current) => {
          setBase(current);
          restart();
        }}
      />
    );
  }

  return (
    <>
      <PageTitle>{title}</PageTitle>
      {content}
    </>
  );
}

/** A canceled task: its data, read only, and why it cannot change. */
function CanceledTask({ task, timeZone }: { task: TaskDetail; timeZone: string }) {
  const today = useFamilyToday(timeZone);
  const list = messages.tasks;
  return (
    <div className="flex flex-col gap-6">
      <div role="note" className="flex items-start gap-3 rounded-md bg-surface-sunken p-4 surface-edge">
        <SlashCircleIcon className="size-icon-md shrink-0 text-ink-muted" />
        <div className="flex flex-col gap-1">
          <p className="text-label text-ink">{text.canceledTitle}</p>
          <p className="text-body text-ink-muted">{text.canceledDescription}</p>
        </div>
      </div>
      <dl className="grid gap-4 rounded-md bg-surface-card p-6 surface-edge sm:grid-cols-2">
        <Detail term={text.category}>{list.categories[task.category]}</Detail>
        <Detail term={text.sections.when}>{describeSchedule(task, Number(today.slice(0, 4)))}</Detail>
        <Detail term={text.crystals}>{list.crystals(task.crystals)}</Detail>
        <Detail term={text.conflict.labels.confirmation}>{task.needsConfirmation ? list.withConfirmation : list.withoutConfirmation}</Detail>
        {task.steps.length > 0 ? (
          <Detail term={text.sections.steps}>
            <ol className="list-decimal pl-6">
              {task.steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          </Detail>
        ) : null}
      </dl>
      <ButtonLink href={`${TASKS_PATH}?status=canceled`} variant="secondary" className="self-start">
        {text.backToList}
      </ButtonLink>
    </div>
  );
}

function Detail({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-caption text-ink-muted">{term}</dt>
      <dd className="text-body text-ink">{children}</dd>
    </div>
  );
}
