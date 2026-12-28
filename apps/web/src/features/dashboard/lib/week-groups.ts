// The entries of a day of the week board, with the choice groups (B4-4) as one item each: the
// group's title and kind, where the child's choice or order stands, and its tasks below.
import { orderedOptions, type ChoiceDay, type ChoiceGroup, type OccurrenceListItem, type TaskListItem, type WeekEntry } from '@hackathon/core';

/** How the group stands that day. */
export type GroupDayState = 'waiting' | 'chosen' | 'missed' | 'ordered' | 'guardians_order' | 'planned';

export type BoardItem =
  | { kind: 'entry'; key: string; entry: WeekEntry<OccurrenceListItem> }
  | {
      kind: 'group';
      key: string;
      group: ChoiceGroup;
      state: GroupDayState;
      /** one_of_three: the chosen task's title. */
      chosenTitle: string | null;
      entries: WeekEntry<OccurrenceListItem>[];
    };

export const weekEntryKey = (entry: WeekEntry<OccurrenceListItem>) =>
  entry.kind === 'recorded' ? entry.occurrence.id : `${entry.planned.taskId}-${entry.planned.day}`;

export interface WeekGroupsContext {
  date: string;
  groups: readonly ChoiceGroup[];
  /** The planned tasks, to know a planned entry's group. */
  tasks: readonly (Pick<TaskListItem, 'id'> & { choiceGroupId?: string | null })[];
  choiceDays: readonly ChoiceDay[];
}

function groupIdOf(entry: WeekEntry<OccurrenceListItem>, tasks: WeekGroupsContext['tasks']): string | null {
  if (entry.kind === 'recorded') return entry.occurrence.task.choiceGroupId ?? null;
  return tasks.find((task) => task.id === entry.planned.taskId)?.choiceGroupId ?? null;
}

const positionIn = (group: ChoiceGroup, taskId: string) => group.options.find((option) => option.taskId === taskId)?.position ?? Number.MAX_SAFE_INTEGER;
const taskIdOf = (entry: WeekEntry<OccurrenceListItem>) => (entry.kind === 'recorded' ? entry.occurrence.taskId : entry.planned.taskId);

/**
 * The day's items in their order: a task outside groups is an entry; the tasks of an active group
 * become one item where the first of them was. An option set aside by the child's choice
 * ('not_chosen') is not shown.
 */
export function groupDayEntries(entries: readonly WeekEntry<OccurrenceListItem>[], context: WeekGroupsContext): BoardItem[] {
  const items: BoardItem[] = [];
  const byGroup = new Map<string, Extract<BoardItem, { kind: 'group' }>>();
  for (const entry of entries) {
    if (entry.kind === 'recorded' && entry.occurrence.status === 'canceled' && entry.occurrence.canceledReason === 'not_chosen') continue;
    const group = context.groups.find((item) => item.id === groupIdOf(entry, context.tasks));
    if (!group) {
      items.push({ kind: 'entry', key: weekEntryKey(entry), entry });
      continue;
    }
    const existing = byGroup.get(group.id);
    if (existing) {
      existing.entries.push(entry);
      continue;
    }
    const item: Extract<BoardItem, { kind: 'group' }> = {
      kind: 'group',
      key: `${group.id}-${context.date}`,
      group,
      state: 'planned',
      chosenTitle: null,
      entries: [entry],
    };
    byGroup.set(group.id, item);
    items.push(item);
  }

  for (const item of byGroup.values()) {
    const recorded = item.entries.flatMap((entry) => (entry.kind === 'recorded' ? [entry.occurrence] : []));
    const choiceDay = context.choiceDays.find((day) => day.groupId === item.group.id && day.day === context.date) ?? null;
    if (recorded.length === 0) {
      item.entries.sort((a, b) => positionIn(item.group, taskIdOf(a)) - positionIn(item.group, taskIdOf(b)));
      continue;
    }
    if (item.group.kind === 'one_of_three') {
      const chosen = recorded.find((occurrence) => occurrence.id === choiceDay?.chosenOccurrenceId);
      item.state = chosen ? 'chosen' : recorded.some((occurrence) => occurrence.missedChoice) || choiceDay?.closedAt ? 'missed' : 'waiting';
      item.chosenTitle = chosen?.task.title ?? null;
      item.entries.sort((a, b) => positionIn(item.group, taskIdOf(a)) - positionIn(item.group, taskIdOf(b)));
    } else {
      item.state = choiceDay?.childOrder ? 'ordered' : 'guardians_order';
      const ordered = orderedOptions(
        choiceDay,
        recorded.map((occurrence) => ({ ...occurrence, task: { ...occurrence.task, choicePosition: positionIn(item.group, occurrence.taskId) } })),
      );
      item.entries = ordered.map((occurrence) => item.entries.find((entry) => entry.kind === 'recorded' && entry.occurrence.id === occurrence.id)!);
    }
  }
  return items;
}
