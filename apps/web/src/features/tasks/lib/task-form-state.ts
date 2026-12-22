// What the task form holds while the guardian types, how it becomes the core's TaskDraft, and how
// the core's problems become messages next to their fields.
import {
  DEFAULT_RULES_CONFIG,
  type TaskCategory,
  type TaskDetail,
  type TaskDraft,
  type TaskDraftError,
  type TaskRepeat,
  type TaskSkill,
} from '@hackathon/core';
import { toStepItems, type StepItem } from '@/features/tasks/lib/step-list';
import { messages } from '@/messages/pt-BR';

const text = messages.taskForm.errors;
const config = DEFAULT_RULES_CONFIG;

export interface TaskFormState {
  childId: string | null;
  title: string;
  icon: string | null;
  category: TaskCategory | null;
  steps: StepItem[];
  repeat: TaskRepeat;
  daysOfWeek: number[];
  /** "" while no date is chosen. */
  dueDate: string;
  timeOfDay: string;
  needsConfirmation: boolean;
  /** As typed: may be empty or not a number until checked. */
  crystals: string;
  timerOn: boolean;
  timerMinutes: string;
  /** Null: the category's default skill. */
  skills: TaskSkill[] | null;
}

export const DEFAULT_TIME = '18:00';

/** A new task: for the child of the link, if any. */
export function newTaskState(childId: string | null): TaskFormState {
  return {
    childId,
    title: '',
    icon: null,
    category: null,
    steps: [],
    repeat: 'recurring',
    daysOfWeek: [],
    dueDate: '',
    timeOfDay: DEFAULT_TIME,
    needsConfirmation: false,
    crystals: '0',
    timerOn: false,
    timerMinutes: '',
    skills: null,
  };
}

/** True when the skills are exactly the default skill of the category, as save_task picks it. */
export function isCategoryDefault(skills: readonly TaskSkill[], defaultSkillId: string | undefined): boolean {
  return skills.length === 1 && skills[0]!.isPrimary && skills[0]!.skillId === defaultSkillId;
}

/** A saved task, ready to edit. defaultSkillId: the category's default skill, kept as "by the category". */
export function taskStateOf(task: TaskDetail, defaultSkillId: string | undefined): TaskFormState {
  return {
    childId: task.childId,
    title: task.title,
    icon: task.icon,
    category: task.category,
    steps: toStepItems(task.steps),
    repeat: task.dueDate ? 'once' : 'recurring',
    daysOfWeek: [...task.daysOfWeek],
    dueDate: task.dueDate ?? '',
    timeOfDay: task.timeOfDay,
    needsConfirmation: task.needsConfirmation,
    crystals: String(task.crystals),
    timerOn: task.timerMinutes !== null,
    timerMinutes: task.timerMinutes === null ? '' : String(task.timerMinutes),
    skills: isCategoryDefault(task.skills, defaultSkillId) ? null : task.skills.map((skill) => ({ ...skill })),
  };
}

/** "" is not 0: an empty field is a problem, not zero crystals. */
const numberOf = (value: string) => (value.trim() === '' ? Number.NaN : Number(value));

export function draftOf(state: TaskFormState, taskId?: string): TaskDraft {
  return {
    ...(taskId ? { id: taskId } : {}),
    childId: state.childId,
    title: state.title,
    icon: state.icon,
    category: state.category,
    steps: state.steps.map((step) => step.text),
    repeat: state.repeat,
    daysOfWeek: state.daysOfWeek,
    dueDate: state.dueDate || null,
    timeOfDay: state.timeOfDay,
    needsConfirmation: state.needsConfirmation,
    crystals: numberOf(state.crystals),
    timerMinutes: state.timerOn ? numberOf(state.timerMinutes) : null,
    skills: state.skills,
  };
}

/** Same values, ignoring the steps' keys: what tells whether there are unsaved changes. */
export function sameFormState(a: TaskFormState, b: TaskFormState): boolean {
  const plain = (state: TaskFormState) => JSON.stringify({ ...state, steps: state.steps.map((step) => step.text) });
  return plain(a) === plain(b);
}

/** The message of a problem found by validateTaskDraft. */
export function draftErrorMessage(error: TaskDraftError): string {
  const position = (error.index ?? 0) + 1;
  switch (error.field) {
    case 'child':
      return text.childRequired;
    case 'title':
      return error.problem === 'too_long' ? text.tooLong(config.taskTitleMaxLength) : text.titleRequired;
    case 'icon':
      return text.iconRequired;
    case 'category':
      return text.categoryRequired;
    case 'steps':
      return text.tooManySteps(config.taskStepsMax);
    case 'step':
      return error.problem === 'too_long' ? text.stepTooLong(position, config.taskStepMaxLength) : text.stepRequired(position);
    case 'days':
      return error.problem === 'invalid' ? text.daysInvalid : text.daysRequired;
    case 'dueDate':
      if (error.problem === 'in_the_past') return text.dueDateInPast;
      return error.problem === 'invalid' ? text.dueDateInvalid : text.dueDateRequired;
    case 'timeOfDay':
      return error.problem === 'invalid' ? text.timeInvalid : text.timeRequired;
    case 'crystals':
      return error.problem === 'out_of_range' ? text.crystalsRange(config.crystalsMax) : text.crystalsWhole;
    case 'timerMinutes':
      return error.problem === 'out_of_range' ? text.timerRange(config.timerMinutesMax) : text.timerWhole;
    case 'skills':
      if (error.problem === 'too_many') return text.skillsTooMany(config.taskSkillsMax);
      if (error.problem === 'one_primary') return text.skillsOnePrimary;
      return error.problem === 'invalid' ? text.skillsInvalid : text.skillsRequired;
  }
}
