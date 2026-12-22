import type { TaskListItem } from '@hackathon/core';
import { createElement } from 'react';
import { ConfirmIcon, MinusCircleIcon, PauseIcon, PlayIcon, SlashCircleIcon, SparkIcon } from '@/components/icons';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CrystalIcon } from '@/features/tasks/components/task-icons';
import { describeSchedule } from '@/features/tasks/lib/describe-schedule';
import { CATEGORY_ICONS, taskIcon } from '@/features/tasks/lib/task-icon';
import { taskPath } from '@/lib/paths';
import { messages } from '@/messages/pt-BR';

const text = messages.tasks;

export type TaskAction = 'pause' | 'resume' | 'cancel';

export interface TaskCardProps {
  task: TaskListItem;
  /** Year of today in the family's timezone: a one-off date of another year shows its year. */
  currentYear: number;
  /** On the "Todos" tab: whose task it is. */
  showChild: boolean;
  /** The action running on this task, if any: its button shows the spinner, the others wait. */
  pending: TaskAction | null;
  onAction: (task: TaskListItem, action: TaskAction) => void;
}

/** One task of /tasks: what, when, for whom, and its actions. Only the buttons act, not the card. */
export function TaskCard({ task, currentYear, showChild, pending, onAction }: TaskCardProps) {
  const CategoryIcon = CATEGORY_ICONS[task.category];
  const canceled = task.status === 'canceled';
  const paused = task.status === 'paused';
  const busy = pending !== null;

  return (
    <Card
      size="sm"
      className="h-full"
      title={
        <span className="flex items-center gap-2">
          {/* createElement: the icon is picked from a fixed table, not a component made here. */}
          {createElement(taskIcon(task), { className: 'size-icon-md shrink-0 text-primary-ink' })}
          {task.title}
        </span>
      }
      description={describeSchedule(task, currentYear)}
      actions={
        canceled ? null : (
          <>
            <ButtonLink href={taskPath(task.id)} variant="secondary" size="sm" aria-label={text.editTask(task.title)}>
              {text.edit}
            </ButtonLink>
            {paused ? (
              <Button
                variant="secondary"
                size="sm"
                icon={<PlayIcon className="size-icon-sm" />}
                aria-label={text.resumeTask(task.title)}
                loading={pending === 'resume'}
                disabled={busy && pending !== 'resume'}
                onClick={() => onAction(task, 'resume')}
              >
                {text.resume}
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                icon={<PauseIcon className="size-icon-sm" />}
                aria-label={text.pauseTask(task.title)}
                loading={pending === 'pause'}
                disabled={busy && pending !== 'pause'}
                onClick={() => onAction(task, 'pause')}
              >
                {text.pause}
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              aria-label={text.cancelTask(task.title)}
              disabled={busy}
              onClick={() => onAction(task, 'cancel')}
            >
              {text.cancel}
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        {paused ? (
          <Badge variant="warning" icon={<PauseIcon className="size-icon-sm" />}>
            {text.paused}
          </Badge>
        ) : null}
        {canceled ? (
          <Badge variant="neutral" icon={<SlashCircleIcon className="size-icon-sm" />}>
            {text.canceled}
          </Badge>
        ) : null}
        <Badge variant="info" icon={<CategoryIcon className="size-icon-sm" />}>
          {text.categories[task.category]}
        </Badge>
        {task.primarySkill ? (
          <Badge variant="neutral" icon={<SparkIcon className="size-icon-sm" />}>
            {task.primarySkill.name}
          </Badge>
        ) : null}
        {task.needsConfirmation ? (
          <Badge variant="success" icon={<ConfirmIcon className="size-icon-sm" />}>
            {text.withConfirmation}
          </Badge>
        ) : (
          <Badge variant="neutral" icon={<MinusCircleIcon className="size-icon-sm" />}>
            {text.withoutConfirmation}
          </Badge>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-caption text-ink-muted">
        <span className="inline-flex items-center gap-1">
          <CrystalIcon className="size-icon-sm text-dusk-ink" />
          {text.crystals(task.crystals)}
        </span>
        {showChild ? (
          <span className="inline-flex items-center gap-2 text-ink">
            <Avatar name={task.child.displayName} color={task.child.avatarColor} size="sm" decorative />
            <span>
              <span className="sr-only">{text.childLabel} </span>
              {task.child.displayName}
            </span>
          </span>
        ) : null}
      </div>
    </Card>
  );
}
