// The task form's draft and its checks, with the limits and rules save_task applies (the database
// answers invalid_input to the same cases). The form runs validateTaskDraft before sending, so
// most mistakes show next to their field; the database checks again.
import { trimName } from '../profiles/names';
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';
import { compareLocalDates, isLocalDate, type LocalDate } from './local-date';
import type { ChildMode } from './occurrence-status';
import type { SaveTaskInput, TaskCategory, TaskSkill } from './task-repository';

/**
 * The default skills every family has, by key, and the child modes each applies to. The database
 * seeds the same list (a test compares them); names and descriptions stay in the database.
 */
export const DEFAULT_SKILLS: readonly { key: string; modes: readonly ChildMode[] }[] = Object.freeze([
  { key: 'self_care', modes: ['child', 'teen'] },
  { key: 'organization', modes: ['child', 'teen'] },
  { key: 'home', modes: ['child', 'teen'] },
  { key: 'school', modes: ['child', 'teen'] },
  { key: 'time', modes: ['child', 'teen'] },
  { key: 'money', modes: ['teen'] },
]);

/** The skill a task trains when the guardians do not choose: save_task uses the same table. */
export const DEFAULT_SKILL_KEY_BY_CATEGORY: Readonly<Record<TaskCategory, string>> = Object.freeze({
  home: 'home',
  family: 'home',
  school: 'school',
  self_care: 'self_care',
  leisure: 'time',
});

export type TaskRepeat = 'recurring' | 'once';

export interface TaskDraft {
  /** Set to update; left out to create. */
  id?: string;
  childId: string | null;
  title: string;
  icon: string | null;
  category: TaskCategory | null;
  /** Step texts in order, as typed. */
  steps: string[];
  repeat: TaskRepeat;
  /** Used when repeat is recurring. 0 = Sunday ... 6 = Saturday. */
  daysOfWeek: number[];
  /** Used when repeat is once. */
  dueDate: LocalDate | null;
  /** "HH:mm". */
  timeOfDay: string;
  needsConfirmation: boolean;
  /** NaN when the field is not a number. */
  crystals: number;
  /** Null: no suggested time. NaN when the field is not a number. */
  timerMinutes: number | null;
  /** Null: the default skill of the category. */
  skills: TaskSkill[] | null;
}

export type TaskDraftField =
  | 'child'
  | 'title'
  | 'icon'
  | 'category'
  | 'steps'
  | 'step'
  | 'days'
  | 'dueDate'
  | 'timeOfDay'
  | 'crystals'
  | 'timerMinutes'
  | 'skills';

export type TaskDraftProblem =
  | 'required'
  | 'too_long'
  | 'too_many'
  | 'invalid'
  | 'in_the_past'
  | 'out_of_range'
  | 'not_whole_number'
  | 'one_primary';

export interface TaskDraftError {
  field: TaskDraftField;
  problem: TaskDraftProblem;
  /** For field "step": the position of the step (0-based). */
  index?: number;
}

export interface TaskDraftContext {
  /** Today in the family's timezone. */
  today: LocalDate;
  /** The due date saved before, when editing: keeping a date that has passed is allowed. */
  savedDueDate?: LocalDate | null;
  config?: RulesConfig;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Length as the database counts it (char_length: code points). */
const length = (value: string) => [...value].length;

/** Title and step texts as they are sent: trimmed, single spaces between words. */
export const trimTaskText = trimName;

/** Every problem of the draft, in the order of the form. An empty list means it can be sent. */
export function validateTaskDraft(draft: TaskDraft, context: TaskDraftContext): TaskDraftError[] {
  const config = context.config ?? DEFAULT_RULES_CONFIG;
  const errors: TaskDraftError[] = [];
  const add = (field: TaskDraftField, problem: TaskDraftProblem, index?: number) =>
    errors.push(index === undefined ? { field, problem } : { field, problem, index });

  if (!draft.childId) add('child', 'required');

  const title = trimTaskText(draft.title);
  if (length(title) === 0) add('title', 'required');
  else if (length(title) > config.taskTitleMaxLength) add('title', 'too_long');

  if (!draft.icon?.trim()) add('icon', 'required');
  if (!draft.category) add('category', 'required');

  if (draft.steps.length > config.taskStepsMax) add('steps', 'too_many');
  draft.steps.forEach((step, index) => {
    const text = trimTaskText(step);
    if (length(text) === 0) add('step', 'required', index);
    else if (length(text) > config.taskStepMaxLength) add('step', 'too_long', index);
  });

  if (draft.repeat === 'recurring') {
    const days = draft.daysOfWeek;
    if (days.length === 0) add('days', 'required');
    else if (days.some((day) => !Number.isInteger(day) || day < 0 || day > 6) || new Set(days).size !== days.length) {
      add('days', 'invalid');
    }
  } else if (!draft.dueDate) {
    add('dueDate', 'required');
  } else if (!isLocalDate(draft.dueDate)) {
    add('dueDate', 'invalid');
  } else if (compareLocalDates(draft.dueDate, context.today) < 0 && draft.dueDate !== context.savedDueDate) {
    // A new or moved date cannot be in the past; an edit may keep the date it had.
    add('dueDate', 'in_the_past');
  }

  if (!draft.timeOfDay) add('timeOfDay', 'required');
  else if (!TIME_PATTERN.test(draft.timeOfDay)) add('timeOfDay', 'invalid');

  if (!Number.isInteger(draft.crystals)) add('crystals', 'not_whole_number');
  else if (draft.crystals < 0 || draft.crystals > config.crystalsMax) add('crystals', 'out_of_range');

  if (draft.timerMinutes !== null) {
    if (!Number.isInteger(draft.timerMinutes)) add('timerMinutes', 'not_whole_number');
    else if (draft.timerMinutes < 1 || draft.timerMinutes > config.timerMinutesMax) add('timerMinutes', 'out_of_range');
  }

  if (draft.skills !== null) {
    const ids = draft.skills.map((skill) => skill.skillId);
    if (ids.length === 0) add('skills', 'required');
    else if (ids.length > config.taskSkillsMax) add('skills', 'too_many');
    else if (new Set(ids).size !== ids.length) add('skills', 'invalid');
    else if (draft.skills.filter((skill) => skill.isPrimary).length !== 1) add('skills', 'one_primary');
  }

  return errors;
}

/**
 * What saveTask receives: trimmed texts, days or a due date by the repeat choice, the primary skill
 * first. Call it after validateTaskDraft returned no errors.
 */
export function taskDraftToInput(draft: TaskDraft): SaveTaskInput {
  const recurring = draft.repeat === 'recurring';
  return {
    ...(draft.id ? { id: draft.id } : {}),
    childId: draft.childId ?? '',
    title: trimTaskText(draft.title),
    icon: draft.icon ?? '',
    category: draft.category ?? 'home',
    needsConfirmation: draft.needsConfirmation,
    crystals: draft.crystals,
    timerMinutes: draft.timerMinutes,
    daysOfWeek: recurring ? [...new Set(draft.daysOfWeek)].sort((a, b) => a - b) : [],
    dueDate: recurring ? null : draft.dueDate,
    timeOfDay: draft.timeOfDay,
    steps: draft.steps.map(trimTaskText),
    ...(draft.skills
      ? { skills: [...draft.skills].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)) }
      : {}),
  };
}
