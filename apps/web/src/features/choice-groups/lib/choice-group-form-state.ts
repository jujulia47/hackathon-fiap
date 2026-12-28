// The choice group form (B4-4): its state, the options as the guardians see them (a task the child
// already has, or a new one from the catalog), and the input save_choice_group reads.
import {
  checkChoiceGroupDraft,
  DEFAULT_RULES_CONFIG,
  type ChoiceGroup,
  type ChoiceGroupKind,
  type ChoiceGroupProblem,
  type ChoiceGroupProblems,
  type NewChoiceTask,
  type SaveChoiceGroupInput,
  type Skill,
  type TaskCategory,
  type TaskListItem,
} from '@hackathon/core';
import { catalogFormState, catalogTitle } from '@/features/tasks/catalog/catalog';
import type { CatalogItem } from '@/features/tasks/catalog/catalog-items';
import { messages } from '@/messages/pt-BR';

const text = messages.choiceGroups.errors;

interface OptionLook {
  /** Stable key for React (and the focus after moving). */
  key: string;
  title: string;
  icon: string;
  category: TaskCategory;
  crystals: number;
}

export type FormOption = (OptionLook & { kind: 'existing'; taskId: string }) | (OptionLook & { kind: 'new'; task: NewChoiceTask });

export interface ChoiceGroupFormState {
  childId: string | null;
  kind: ChoiceGroupKind | null;
  title: string;
  daysOfWeek: number[];
  timeOfDay: string;
  options: FormOption[];
}

export const newChoiceGroupState = (childId: string | null): ChoiceGroupFormState => ({
  childId,
  kind: null,
  title: '',
  daysOfWeek: [],
  timeOfDay: '',
  options: [],
});

let nextKey = 0;
const newKey = () => `option-${++nextKey}`;

export const existingOption = (task: TaskListItem): FormOption => ({
  key: newKey(),
  kind: 'existing',
  taskId: task.id,
  title: task.title,
  icon: task.icon,
  category: task.category,
  crystals: task.crystals,
});

/** A new task from a catalog item, with the item's skills and steps (the group gives the days and time). */
export function catalogOption(item: CatalogItem, childId: string, skills: readonly Skill[]): FormOption {
  const filled = catalogFormState(item, childId, skills);
  const task: NewChoiceTask = {
    title: catalogTitle(item),
    icon: item.icon,
    category: item.category,
    needsConfirmation: item.needsConfirmation,
    crystals: item.crystals,
    steps: filled.steps.map((step) => step.text),
    ...(filled.skills ? { skills: filled.skills } : {}),
  };
  return { key: newKey(), kind: 'new', task, title: task.title, icon: item.icon, category: item.category, crystals: item.crystals };
}

/** The form of a saved group: its options in order, read from the tasks list. */
export function groupFormState(group: ChoiceGroup, tasks: readonly TaskListItem[]): ChoiceGroupFormState {
  const options = [...group.options]
    .sort((a, b) => a.position - b.position)
    .flatMap((option) => {
      const task = tasks.find((item) => item.id === option.taskId);
      return task ? [existingOption(task)] : [];
    });
  return {
    childId: group.childId,
    kind: group.kind,
    title: group.title,
    daysOfWeek: [...group.daysOfWeek],
    timeOfDay: group.timeOfDay,
    options,
  };
}

/** The tasks a group may take: the child's, not canceled, in no other group, not in the form yet. */
export function availableTasks(tasks: readonly TaskListItem[], state: ChoiceGroupFormState, groupId?: string): TaskListItem[] {
  const taken = new Set(state.options.flatMap((option) => (option.kind === 'existing' ? [option.taskId] : [])));
  return tasks.filter(
    (task) =>
      task.childId === state.childId &&
      task.status !== 'canceled' &&
      (!task.choiceGroupId || task.choiceGroupId === groupId) &&
      !taken.has(task.id),
  );
}

export function checkGroupForm(state: ChoiceGroupFormState): ChoiceGroupProblems {
  return checkChoiceGroupDraft({
    kind: state.kind,
    title: state.title,
    daysOfWeek: state.daysOfWeek,
    timeOfDay: state.timeOfDay,
    optionCount: state.options.length,
    existingTaskIds: state.options.flatMap((option) => (option.kind === 'existing' ? [option.taskId] : [])),
  });
}

export function problemMessage(problem: ChoiceGroupProblem): string {
  const config = DEFAULT_RULES_CONFIG;
  switch (problem) {
    case 'title_too_long':
      return text.title_too_long(config.taskTitleMaxLength);
    case 'too_few_options':
      return text.too_few_options(config.choiceGroupMinOptions);
    case 'too_many_options':
      return text.too_many_options(config.choiceGroupMaxOptions);
    default:
      return text[problem];
  }
}

export function toSaveChoiceGroupInput(state: ChoiceGroupFormState, groupId?: string): SaveChoiceGroupInput {
  return {
    ...(groupId ? { id: groupId } : {}),
    childId: state.childId ?? '',
    kind: state.kind ?? 'order',
    title: state.title.trim().replace(/\s+/g, ' '),
    daysOfWeek: state.daysOfWeek,
    timeOfDay: state.timeOfDay,
    options: state.options.map((option) => (option.kind === 'existing' ? { taskId: option.taskId } : { task: option.task })),
  };
}
