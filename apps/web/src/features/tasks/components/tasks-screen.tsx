'use client';

import { TASK_CATEGORIES, firstName, type ChildMember, type ChoiceGroup, type OccurrenceListItem, type RepositoryError, type TaskListItem } from '@hackathon/core';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { PageTitle } from '@/components/page-title';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { Select } from '@/components/ui/select';
import { Tabs } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { ChoiceGroupCard } from '@/features/choice-groups/components/choice-group-card';
import { RescheduleDialog } from '@/features/reschedule/components/reschedule-dialog';
import { TaskCard, type TaskAction } from '@/features/tasks/components/task-card';
import {
  readTaskFilters,
  statusesOf,
  taskFiltersQuery,
  TASK_SITUATIONS,
  type TaskListFilters,
} from '@/features/tasks/lib/task-filters';
import { useFamilyToday } from '@/hooks/use-family-today';
import { useMyContext } from '@/hooks/use-my-context';
import { timeIn } from '@/lib/dates/today-in';
import { errorMessage } from '@/lib/errors/error-message';
import { NEW_CHILD_PATH, NEW_TASK_PATH, TASKS_PATH } from '@/lib/paths';
import {
  asRepositoryError,
  useListChoiceGroupsQuery,
  useListMembersQuery,
  useListOccurrencesQuery,
  useListTasksQuery,
  useRemoveChoiceGroupMutation,
  useSetTaskStatusMutation,
} from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.tasks;
const ALL = 'all';
const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

const isChild = (member: { kind: string }): member is ChildMember => member.kind === 'child';
const isVersionConflict = (error: RepositoryError) => error.kind === 'rule' && error.code === 'version_conflict';

/** /tasks: the family's tasks by child, with filters in the URL and the pause, resume and cancel actions. */
export function TasksScreen() {
  const router = useRouter();
  const filters = readTaskFilters(useSearchParams());
  const context = useMyContext();
  const members = useListMembersQuery();
  const children = members.data?.filter(isChild) ?? [];
  // A child of another family, or removed: the "Todos" tab.
  const childId = children.some((child) => child.id === filters.childId) ? filters.childId : null;

  const setFilters = (next: TaskListFilters) => router.push(`${TASKS_PATH}${taskFiltersQuery(next)}`, { scroll: false });

  let content;
  if (members.isLoading || context.isLoading) {
    content = <LoadingState label={text.loading} lines={4} />;
  } else if (members.isError || context.isError || !members.data) {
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
        icon="child"
        title={text.noChildrenTitle}
        description={text.noChildrenDescription}
        action={<ButtonLink href={NEW_CHILD_PATH}>{text.addChild}</ButtonLink>}
      />
    );
  } else {
    const panel = (
      <TaskList
        filters={{ ...filters, childId }}
        timeZone={context.data?.family.timezone ?? DEFAULT_TIMEZONE}
        onFiltersChange={setFilters}
      />
    );
    content = (
      <Tabs
        label={text.childTabs}
        value={childId ?? ALL}
        onValueChange={(id) => setFilters({ ...filters, childId: id === ALL ? null : id })}
        items={[
          { id: ALL, label: text.allChildren, panel: childId === null ? panel : null },
          ...children.map((child) => ({
            id: child.id,
            label: (
              <span className="flex items-center gap-2">
                <Avatar name={child.displayName} color={child.avatarColor} size="sm" decorative />
                {child.displayName}
              </span>
            ),
            panel: childId === child.id ? panel : null,
          })),
        ]}
      />
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>{text.title}</PageTitle>
        {children.length > 0 ? <ButtonLink href={newTaskHref(childId)}>{text.newTask}</ButtonLink> : null}
      </div>
      {content}
    </>
  );
}

/** The new task form starts on the child of the open tab (B2-9 reads ?child=). */
const newTaskHref = (childId: string | null) => (childId ? `${NEW_TASK_PATH}?child=${encodeURIComponent(childId)}` : NEW_TASK_PATH);

interface TaskListProps {
  filters: TaskListFilters;
  timeZone: string;
  onFiltersChange: (filters: TaskListFilters) => void;
}

function TaskList({ filters, timeZone, onFiltersChange }: TaskListProps) {
  const toast = useToast();
  const today = useFamilyToday(timeZone);
  const currentYear = Number(today.slice(0, 4));
  const tasks = useListTasksQuery({
    ...(filters.childId ? { childId: filters.childId } : {}),
    statuses: statusesOf(filters.situation),
  });
  const groups = useListChoiceGroupsQuery({ ...(filters.childId ? { childId: filters.childId } : {}), statuses: ['active'] });
  const [setTaskStatus] = useSetTaskStatusMutation();
  const [removeGroup, { isLoading: removingGroup }] = useRemoveChoiceGroupMutation();
  const [toRemove, setToRemove] = useState<ChoiceGroup | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ taskId: string; action: TaskAction } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toCancel, setToCancel] = useState<TaskListItem | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  // "Mudar horário de hoje" (B4-5): today's occurrences of the children in the list.
  const [rescheduling, setRescheduling] = useState<OccurrenceListItem | null>(null);
  const canceledOne = useRef(false);
  const countRef = useRef<HTMLParagraphElement>(null);

  const visible = (tasks.data ?? []).filter((task) => !filters.category || task.category === filters.category);
  // A choice group (B4-4) is one item with its tasks: shown when one of its tasks is in the list.
  const activeGroups = groups.data ?? [];
  const inGroup = (task: TaskListItem) => activeGroups.some((group) => group.id === task.choiceGroupId);
  const groupItems = activeGroups.flatMap((group) => {
    const members = [...group.options]
      .sort((a, b) => a.position - b.position)
      .flatMap((option) => visible.filter((task) => task.id === option.taskId));
    return members.length > 0 ? [{ group, tasks: members }] : [];
  });
  const childIds = [...new Set(visible.map((task) => task.childId))].sort();
  const todays = useListOccurrencesQuery({ childIds, from: today, to: today }, { skip: childIds.length === 0 });
  const todayOf = (task: TaskListItem) => {
    const occurrence = todays.data?.find((item) => item.taskId === task.id);
    return occurrence ? { occurrence, time: timeIn(occurrence.scheduledAt, timeZone) } : null;
  };
  const items = [
    ...groupItems.map((entry) => ({ kind: 'group' as const, key: entry.group.id, time: entry.group.timeOfDay, title: entry.group.title, entry })),
    ...visible.filter((task) => !inGroup(task)).map((task) => ({ kind: 'task' as const, key: task.id, time: task.timeOfDay, title: task.title, task })),
  ].sort((a, b) => a.time.localeCompare(b.time) || a.title.localeCompare(b.title));

  const confirmRemove = async () => {
    if (!toRemove || removingGroup) return;
    setRemoveError(null);
    try {
      await removeGroup({ groupId: toRemove.id, expectedVersion: toRemove.version }).unwrap();
      toast.show({ variant: 'success', message: messages.choiceGroups.removedToast });
      canceledOne.current = true;
      setToRemove(null);
    } catch (caught) {
      const error = asRepositoryError(caught);
      if (isVersionConflict(error)) void groups.refetch();
      setRemoveError(errorMessage(error, { timeZone }));
    }
  };

  /** Sends the status with the version read. A conflict shows who changed the task and reloads the list. */
  const changeStatus = async (task: TaskListItem, action: TaskAction, showError: (message: string) => void) => {
    // After a reload, the list holds the current version of the task.
    const current = tasks.data?.find((item) => item.id === task.id) ?? task;
    const status = action === 'pause' ? 'paused' : action === 'resume' ? 'active' : 'canceled';
    setPending({ taskId: task.id, action });
    try {
      await setTaskStatus({ taskId: current.id, status, expectedVersion: current.version }).unwrap();
      const toastText = { pause: text.pausedToast, resume: text.resumedToast, cancel: text.canceledToast }[action];
      toast.show({ variant: 'success', message: toastText });
      return true;
    } catch (caught) {
      const error = asRepositoryError(caught);
      const message = errorMessage(error, { timeZone });
      if (isVersionConflict(error)) {
        void tasks.refetch();
        showError(`${message} ${text.reloaded}`);
      } else {
        showError(message);
      }
      return false;
    } finally {
      setPending(null);
    }
  };

  const onAction = (task: TaskListItem, action: TaskAction) => {
    setActionError(null);
    if (action === 'cancel') {
      setCancelError(null);
      setToCancel(task);
      return;
    }
    void changeStatus(task, action, setActionError);
  };

  const confirmCancel = async () => {
    if (!toCancel || pending) return;
    const done = await changeStatus(toCancel, 'cancel', setCancelError);
    if (done) {
      canceledOne.current = true;
      setToCancel(null);
    }
  };

  let list;
  if (tasks.isLoading) {
    list = <LoadingState label={text.loading} lines={3} />;
  } else if (tasks.isError || !tasks.data) {
    list = <ErrorState title={text.loadError} description={messages.errors.infrastructure} onRetry={() => void tasks.refetch()} />;
  } else if (items.length === 0) {
    list = (
      <EmptyState
        icon="list"
        title={filters.situation === 'canceled' ? text.emptyCanceledTitle : text.emptyTitle}
        description={text.emptyDescription}
        action={<ButtonLink href={newTaskHref(filters.childId)}>{text.createTask}</ButtonLink>}
      />
    );
  } else {
    list = (
      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((item) => (
          <li key={item.key}>
            {item.kind === 'group' ? (
              <ChoiceGroupCard
                group={item.entry.group}
                tasks={item.entry.tasks}
                currentYear={currentYear}
                showChild={filters.childId === null}
                removing={removingGroup && toRemove?.id === item.entry.group.id}
                onRemove={(group) => {
                  setRemoveError(null);
                  setToRemove(group);
                }}
              />
            ) : (
              <TaskCard
                task={item.task}
                currentYear={currentYear}
                showChild={filters.childId === null}
                pending={pending?.taskId === item.task.id ? pending.action : null}
                onAction={onAction}
                today={todayOf(item.task)}
                onReschedule={setRescheduling}
              />
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={text.filtersTitle} className="flex flex-wrap gap-4">
        <Select
          label={text.category}
          value={filters.category ?? ''}
          onChange={(event) => onFiltersChange({ ...filters, category: (event.target.value || null) as TaskListFilters['category'] })}
        >
          <option value="">{text.allCategories}</option>
          {TASK_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {text.categories[category]}
            </option>
          ))}
        </Select>
        <Select
          label={text.situation}
          value={filters.situation}
          onChange={(event) => onFiltersChange({ ...filters, situation: event.target.value as TaskListFilters['situation'] })}
        >
          {TASK_SITUATIONS.map((situation) => (
            <option key={situation} value={situation}>
              {text.situations[situation]}
            </option>
          ))}
        </Select>
      </div>
      {actionError ? (
        <AlertBanner tone="error">{actionError}</AlertBanner>
      ) : null}
      {tasks.data ? (
        <p ref={countRef} tabIndex={-1} className="text-caption text-ink-muted outline-none">
          {text.count(visible.length)}
        </p>
      ) : null}
      {list}
      <RescheduleDialog
        occurrence={rescheduling}
        childName={rescheduling ? firstName(visible.find((task) => task.id === rescheduling.taskId)?.child.displayName ?? '') : ''}
        timeZone={timeZone}
        onClose={() => setRescheduling(null)}
        onDone={(occurrence, newTime) => {
          const child = firstName(visible.find((task) => task.id === occurrence.taskId)?.child.displayName ?? '');
          toast.show({ variant: 'success', message: messages.reschedule.done(occurrence.task.title, child, timeIn(newTime, timeZone)) });
          setRescheduling(null);
        }}
      />
      <Dialog
        variant="confirm"
        destructive
        open={toCancel !== null}
        onClose={() => setToCancel(null)}
        title={toCancel ? text.cancelTitle(toCancel.title) : text.confirmCancel}
        description={text.cancelDescription}
        confirmLabel={text.confirmCancel}
        cancelLabel={text.keepTask}
        confirmLoading={pending?.action === 'cancel'}
        onConfirm={() => void confirmCancel()}
        // Canceled: the card (and the button that opened this) leaves the list, so the focus goes
        // to the count above it. Kept: back to the task's button.
        finalFocus={() => {
          const toCount = canceledOne.current;
          canceledOne.current = false;
          return toCount ? countRef.current : null;
        }}
      >
        {cancelError ? (
          <AlertBanner tone="error">{cancelError}</AlertBanner>
        ) : null}
      </Dialog>
      <Dialog
        variant="confirm"
        destructive
        open={toRemove !== null}
        onClose={() => setToRemove(null)}
        title={toRemove ? messages.choiceGroups.removeTitle(toRemove.title) : messages.choiceGroups.confirmRemove}
        description={messages.choiceGroups.removeDescription}
        confirmLabel={messages.choiceGroups.confirmRemove}
        cancelLabel={messages.choiceGroups.keepGroup}
        confirmLoading={removingGroup}
        onConfirm={() => void confirmRemove()}
        finalFocus={() => {
          const toCount = canceledOne.current;
          canceledOne.current = false;
          return toCount ? countRef.current : null;
        }}
      >
        {removeError ? <AlertBanner tone="error">{removeError}</AlertBanner> : null}
      </Dialog>
    </div>
  );
}
