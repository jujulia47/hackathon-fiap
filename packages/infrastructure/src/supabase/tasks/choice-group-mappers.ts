// snake_case <-> camelCase for choice groups and their days (B4-4).
import type {
  ChoiceDay,
  ChoiceDayState,
  ChoiceGroup,
  ChoiceGroupKind,
  ChoiceGroupOption,
  ChoiceOptionInput,
  SaveChoiceGroupInput,
  TaskStatus,
} from '@hackathon/core';
import type { Json, Tables } from '../database.types';

/** What save_choice_group and remove_choice_group return: the row with its options (snake_case). */
export interface ChoiceGroupSnapshot {
  id: string;
  child_id: string;
  kind: ChoiceGroupKind;
  title: string;
  days_of_week: number[] | null;
  time_of_day: string | null;
  status: TaskStatus;
  version: number;
  updated_by: string | null;
  updated_at: string;
  options: { task_id: string; position: number | null }[];
}

const byPosition = (a: ChoiceGroupOption, b: ChoiceGroupOption) => a.position - b.position;

export function toChoiceGroup(row: ChoiceGroupSnapshot): ChoiceGroup {
  return {
    id: row.id,
    childId: row.child_id,
    kind: row.kind,
    title: row.title,
    daysOfWeek: row.days_of_week ?? [],
    // Postgres sends time as HH:mm:ss; the domain uses HH:mm.
    timeOfDay: (row.time_of_day ?? '').slice(0, 5),
    status: row.status,
    version: row.version,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
    options: row.options.map((option, index) => ({ taskId: option.task_id, position: option.position ?? index })).sort(byPosition),
  };
}

// The group and its tasks (through tasks.choice_group_id), each under its own RLS.
export const CHOICE_GROUP_COLUMNS = '*, tasks(id, choice_position)';

export type ChoiceGroupRow = Tables<'choice_groups'> & { tasks: Pick<Tables<'tasks'>, 'id' | 'choice_position'>[] };

export function fromChoiceGroupRow(row: ChoiceGroupRow): ChoiceGroup {
  const { tasks, ...group } = row;
  return toChoiceGroup({ ...group, options: tasks.map((task) => ({ task_id: task.id, position: task.choice_position })) });
}

function toOptionJson(option: ChoiceOptionInput): Json {
  if ('taskId' in option) return { task_id: option.taskId };
  const { task } = option;
  const json: Record<string, Json | undefined> = {
    title: task.title,
    icon: task.icon,
    category: task.category,
    needs_confirmation: task.needsConfirmation,
    crystals: task.crystals,
    timer_minutes: task.timerMinutes,
    steps: task.steps,
    skills: task.skills?.map((skill) => ({ skill_id: skill.skillId, is_primary: skill.isPrimary })),
  };
  return { task: Object.fromEntries(Object.entries(json).filter(([, value]) => value !== undefined)) as Json };
}

/** The JSON save_choice_group reads. */
export function toSaveChoiceGroupJson(input: SaveChoiceGroupInput): Json {
  return {
    ...(input.id ? { id: input.id } : {}),
    child_id: input.childId,
    kind: input.kind,
    title: input.title,
    days_of_week: input.daysOfWeek,
    time_of_day: input.timeOfDay,
    options: input.options.map(toOptionJson),
  };
}

export function toChoiceDayState(row: Tables<'choice_group_days'>): ChoiceDayState {
  return {
    id: row.id,
    groupId: row.group_id,
    childId: row.child_id,
    day: row.day,
    chosenOccurrenceId: row.chosen_occurrence_id,
    chosenAt: row.chosen_at,
    childOrder: row.child_order,
    orderedAt: row.ordered_at,
    closedAt: row.closed_at,
    version: row.version,
  };
}

export const CHOICE_DAY_COLUMNS = '*, group:choice_groups(kind, title)';

export type ChoiceDayRow = Tables<'choice_group_days'> & { group: Pick<Tables<'choice_groups'>, 'kind' | 'title'> };

export function toChoiceDay(row: ChoiceDayRow): ChoiceDay {
  return { ...toChoiceDayState(row), group: { kind: row.group.kind, title: row.group.title } };
}
