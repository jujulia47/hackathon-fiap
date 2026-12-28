import { POSTPONABLE_STATUSES, type OccurrenceListItem, type TaskListItem } from '@hackathon/core';
import { Icon } from '@/components/icons';
import { CategorySquare } from '@/components/ui/category-square';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CrystalChip } from '@/components/ui/crystal-chip';
import { describeSchedule } from '@/features/tasks/lib/describe-schedule';
import { CATEGORY_ICONS, taskIconName } from '@/lib/task-icon';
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
  /** Today's occurrence of the task, with its time in the family's time zone ("16:30"), if any. */
  today?: { occurrence: OccurrenceListItem; time: string } | null;
  /** "Mudar horário de hoje" (B4-5): only for today's occurrence to do or paused. */
  onReschedule?: (occurrence: OccurrenceListItem) => void;
}

/** One task of /tasks: what, when, for whom, and its actions. Only the buttons act, not the card. */
export function TaskCard({ task, currentYear, showChild, pending, onAction, today = null, onReschedule }: TaskCardProps) {
  const canceled = task.status === 'canceled';
  const paused = task.status === 'paused';
  const busy = pending !== null;
  const movable = today !== null && onReschedule !== undefined && (POSTPONABLE_STATUSES as readonly string[]).includes(today.occurrence.status);

  return (
    <Card
      className="h-full"
      title={
        <span className="flex items-center gap-2">
          <CategorySquare category={task.category} icon={taskIconName(task)} />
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
                icon={<Icon name="play" className="size-icon-sm" />}
                aria-label={pending === 'resume' ? text.resumingTask(task.title) : text.resumeTask(task.title)}
                loading={pending === 'resume'}
                loadingText={text.resuming}
                disabled={busy && pending !== 'resume'}
                onClick={() => onAction(task, 'resume')}
              >
                {text.resume}
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                icon={<Icon name="pause" className="size-icon-sm" />}
                aria-label={pending === 'pause' ? text.pausingTask(task.title) : text.pauseTask(task.title)}
                loading={pending === 'pause'}
                loadingText={text.pausing}
                disabled={busy && pending !== 'pause'}
                onClick={() => onAction(task, 'pause')}
              >
                {text.pause}
              </Button>
            )}
            {movable ? (
              <Button
                variant="secondary"
                size="sm"
                icon={<Icon name="postpone" className="size-icon-sm" />}
                aria-label={messages.reschedule.actionFor(task.title)}
                disabled={busy}
                onClick={() => onReschedule(today.occurrence)}
              >
                {messages.reschedule.action}
              </Button>
            ) : null}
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
          <Badge variant="muted" icon="pause">
            {text.paused}
          </Badge>
        ) : null}
        {today && today.occurrence.postponeCount > 0 && !canceled ? (
          <Badge variant="neutral" icon="postpone">
            {messages.reschedule.postponedTo(today.time)}
          </Badge>
        ) : null}
        {canceled ? (
          <Badge variant="outline" icon="close">
            {text.canceled}
          </Badge>
        ) : null}
        <Badge variant="help" icon={CATEGORY_ICONS[task.category]}>
          {text.categories[task.category]}
        </Badge>
        {task.primarySkill ? (
          <Badge variant="neutral" icon="sparkle">
            {task.primarySkill.name}
          </Badge>
        ) : null}
        {task.needsConfirmation ? (
          <Badge variant="success" icon="stamp">
            {text.withConfirmation}
          </Badge>
        ) : (
          <Badge variant="neutral" icon="minus">
            {text.withoutConfirmation}
          </Badge>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-caption text-ink-muted">
        <CrystalChip amount={task.crystals} />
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
