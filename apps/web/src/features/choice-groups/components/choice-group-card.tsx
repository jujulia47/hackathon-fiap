import type { ChoiceGroup, TaskListItem } from '@hackathon/core';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CategorySquare } from '@/components/ui/category-square';
import { CrystalChip } from '@/components/ui/crystal-chip';
import { describeSchedule } from '@/features/tasks/lib/describe-schedule';
import { choiceGroupPath } from '@/lib/paths';
import { taskIconName } from '@/lib/task-icon';
import { messages } from '@/messages/pt-BR';

const text = messages.choiceGroups;

export interface ChoiceGroupCardProps {
  group: ChoiceGroup;
  /** The group's tasks, in its order. */
  tasks: TaskListItem[];
  currentYear: number;
  showChild: boolean;
  removing: boolean;
  onRemove: (group: ChoiceGroup) => void;
}

/** A choice group in /tasks (B4-4): one item with its tasks, its kind and schedule, and Edit and Remove. */
export function ChoiceGroupCard({ group, tasks, currentYear, showChild, removing, onRemove }: ChoiceGroupCardProps) {
  const child = tasks[0]?.child;
  return (
    <Card
      className="h-full"
      title={
        <span className="flex items-center gap-2">
          <Icon name="list" className="size-icon-md text-primary-ink" />
          {group.title}
        </span>
      }
      description={describeSchedule({ daysOfWeek: group.daysOfWeek, timeOfDay: group.timeOfDay, dueDate: null }, currentYear)}
      actions={
        <>
          <ButtonLink href={choiceGroupPath(group.id)} variant="secondary" size="sm" aria-label={text.card.editGroup(group.title)}>
            {text.card.edit}
          </ButtonLink>
          <Button variant="ghost" size="sm" aria-label={text.card.removeGroup(group.title)} disabled={removing} onClick={() => onRemove(group)}>
            {text.card.remove}
          </Button>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="help" icon="sparkle">
          {text.card.badge}
        </Badge>
        <Badge variant="neutral" icon={group.kind === 'order' ? 'list' : 'star'}>
          {text.kinds[group.kind].label}
        </Badge>
      </div>
      <ol aria-label={text.card.optionsLabel} className="flex flex-col gap-2">
        {tasks.map((task) => (
          <li key={task.id} className="flex flex-wrap items-center gap-2 text-body text-ink">
            <CategorySquare category={task.category} icon={taskIconName(task)} />
            <span className="min-w-0 flex-1">{task.title}</span>
            {task.status === 'paused' ? (
              <Badge variant="muted" icon="pause">
                {messages.tasks.paused}
              </Badge>
            ) : null}
            <CrystalChip amount={task.crystals} />
          </li>
        ))}
      </ol>
      {showChild && child ? (
        <span className="inline-flex items-center gap-2 text-caption text-ink">
          <Avatar name={child.displayName} color={child.avatarColor} size="sm" decorative />
          <span>
            <span className="sr-only">{messages.tasks.childLabel} </span>
            {child.displayName}
          </span>
        </span>
      ) : null}
    </Card>
  );
}
