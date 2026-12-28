// "Eu escolho" (B4-4): choice groups the guardians build ("Grupo de escolha") and the child uses.
// - order ("Escolha a ordem"): every task of the group is due; the child only decides the order.
// - one_of_three ("Escolha 1 de 3"): 2 or 3 options, one is enough. The child may change the choice
//   until the chosen one starts; the others leave the day (canceled as 'not_chosen', never not_done).
//   A day closed without a choice becomes one not_done, in the group's primary skill.
// The rules themselves are the database's (choose_option, set_order, the day close; ADR-004); these
// are the shapes, the form's checks and how the child's day shows the groups.
import type { RepositoryResult } from '../errors/repository-errors';
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';
import { trimName } from '../profiles/names';
import type { LocalDate } from './local-date';
import type { OccurrenceListItem, OccurrenceRange } from './occurrence-repository';
import type { OccurrenceStatus } from './occurrence-status';
import type { TaskStatus } from './recurrence';
import type { TaskCategory, TaskSkill } from './task-repository';

export const CHOICE_GROUP_KINDS = ['order', 'one_of_three'] as const;
export type ChoiceGroupKind = (typeof CHOICE_GROUP_KINDS)[number];

export interface ChoiceGroupOption {
  taskId: string;
  /** The guardians' order, 0 first. */
  position: number;
}

export interface ChoiceGroup {
  id: string;
  childId: string;
  kind: ChoiceGroupKind;
  title: string;
  /** 0 = Sunday ... 6 = Saturday; the tasks of the group follow it. */
  daysOfWeek: number[];
  /** "HH:mm". */
  timeOfDay: string;
  /** active, or canceled once removed. */
  status: TaskStatus;
  /** Send it back as expectedVersion when saving or removing. */
  version: number;
  updatedBy: string | null;
  /** ISO date-time. */
  updatedAt: string;
  /** In the guardians' order. */
  options: ChoiceGroupOption[];
}

/** A new task made for the group (from the catalog): the group gives it the child and the schedule. */
export interface NewChoiceTask {
  title: string;
  icon: string;
  category: TaskCategory;
  needsConfirmation?: boolean;
  crystals?: number;
  timerMinutes?: number | null;
  steps?: string[];
  skills?: TaskSkill[];
}

/** An option of the form: a task the child already has, or a new one. */
export type ChoiceOptionInput = { taskId: string } | { task: NewChoiceTask };

export interface SaveChoiceGroupInput {
  /** Leave out to create. */
  id?: string;
  childId: string;
  kind: ChoiceGroupKind;
  title: string;
  daysOfWeek: number[];
  timeOfDay: string;
  /** choiceGroupMinOptions to choiceGroupMaxOptions, in the order the child sees them. */
  options: ChoiceOptionInput[];
}

export interface ChoiceGroupFilter {
  childId?: string;
  /** Leave out for every status. */
  statuses?: TaskStatus[];
}

export interface ChoiceGroupRepository {
  listChoiceGroups(filter?: ChoiceGroupFilter): RepositoryResult<ChoiceGroup[]>;
  /**
   * Creates (no id) or updates (with id and expectedVersion; a stale one is version_conflict).
   * Tasks that leave the group are paused; new tasks are created with the group's schedule.
   */
  saveChoiceGroup(input: SaveChoiceGroupInput, expectedVersion?: number): RepositoryResult<ChoiceGroup>;
  /** The group is canceled and its tasks leave it paused. */
  removeChoiceGroup(groupId: string, expectedVersion: number): RepositoryResult<ChoiceGroup>;
}

/** The group on one day: the child's choice or order. */
export interface ChoiceDayState {
  id: string;
  groupId: string;
  childId: string;
  day: LocalDate;
  /** one_of_three: the chosen option (an occurrence of that day). */
  chosenOccurrenceId: string | null;
  chosenAt: string | null;
  /** order: the occurrences of that day in the child's order; null until the child orders them. */
  childOrder: string[] | null;
  orderedAt: string | null;
  /** Set by the day close. */
  closedAt: string | null;
  version: number;
}

export interface ChoiceDay extends ChoiceDayState {
  group: { kind: ChoiceGroupKind; title: string };
}

export interface ChooseOptionInput {
  choiceDayId: string;
  occurrenceId: string;
}

export interface SetOrderInput {
  choiceDayId: string;
  /** Every occurrence of the group that day, once, in the child's order. */
  occurrenceIds: string[];
}

/** The child's side: the groups of the day, and the two actions (ADR-004: functions in the database). */
export interface ChoiceDayRepository {
  /** The group days of the children in the range, each with its group's kind and title. */
  listChoiceDays(range: OccurrenceRange): RepositoryResult<ChoiceDay[]>;
  /** Idempotent. choice_locked once the chosen option started. */
  chooseOption(input: ChooseOptionInput): RepositoryResult<ChoiceDayState>;
  /** Idempotent. */
  setOrder(input: SetOrderInput): RepositoryResult<ChoiceDayState>;
}

// The form -----------------------------------------------------------------------------------

export interface ChoiceGroupDraft {
  kind: ChoiceGroupKind | null;
  title: string;
  daysOfWeek: number[];
  timeOfDay: string;
  /** How many options, and the ids of the existing tasks among them. */
  optionCount: number;
  existingTaskIds: string[];
}

export type ChoiceGroupProblem = 'kind_required' | 'title_required' | 'title_too_long' | 'days_required' | 'time_required' | 'too_few_options' | 'too_many_options' | 'repeated_option';

export type ChoiceGroupProblems = Partial<Record<'kind' | 'title' | 'days' | 'time' | 'options', ChoiceGroupProblem>>;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The same checks as save_choice_group, field by field, so the form says what to fix. */
export function checkChoiceGroupDraft(draft: ChoiceGroupDraft, config: RulesConfig = DEFAULT_RULES_CONFIG): ChoiceGroupProblems {
  const problems: ChoiceGroupProblems = {};
  if (!draft.kind) problems.kind = 'kind_required';
  const title = [...trimName(draft.title)].length;
  if (title === 0) problems.title = 'title_required';
  else if (title > config.taskTitleMaxLength) problems.title = 'title_too_long';
  if (draft.daysOfWeek.length === 0) problems.days = 'days_required';
  if (!TIME.test(draft.timeOfDay)) problems.time = 'time_required';
  if (new Set(draft.existingTaskIds).size !== draft.existingTaskIds.length) problems.options = 'repeated_option';
  else if (draft.optionCount < config.choiceGroupMinOptions) problems.options = 'too_few_options';
  else if (draft.optionCount > config.choiceGroupMaxOptions) problems.options = 'too_many_options';
  return problems;
}

// The order -----------------------------------------------------------------------------------

type GroupedItem = Pick<OccurrenceListItem, 'id' | 'task'>;

const positionOf = (item: GroupedItem) => item.task.choicePosition ?? Number.MAX_SAFE_INTEGER;

/**
 * The occurrences of an order group in the order of the day: the child's, once set, or else the
 * guardians'. An occurrence the child's order does not know (added later) goes at the end.
 */
export function orderedOptions<T extends GroupedItem>(choiceDay: Pick<ChoiceDayState, 'childOrder'> | null, items: readonly T[]): T[] {
  const byGuardians = [...items].sort((a, b) => positionOf(a) - positionOf(b));
  const order = choiceDay?.childOrder;
  if (!order) return byGuardians;
  const rank = (item: T) => {
    const index = order.indexOf(item.id);
    return index === -1 ? order.length + byGuardians.indexOf(item) : index;
  };
  return [...byGuardians].sort((a, b) => rank(a) - rank(b));
}

/** "Subir" (-1) or "Descer" (+1): the ids with one moved; the same ids when it cannot move. */
export function moveInOrder(ids: readonly string[], index: number, delta: -1 | 1): string[] {
  const target = index + delta;
  if (index < 0 || index >= ids.length || target < 0 || target >= ids.length) return [...ids];
  const next = [...ids];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

// The child's day -------------------------------------------------------------------------------

/** One occurrence of the day; when it belongs to a group, what the screen needs to show about it. */
export interface OccurrenceEntry<T> {
  kind: 'occurrence';
  id: string;
  status: OccurrenceStatus;
  scheduledAt: string;
  occurrence: T;
  group:
    | { kind: 'one_of_three'; choiceDay: ChoiceDay; title: string; canChange: boolean }
    | { kind: 'order'; choiceDay: ChoiceDay; title: string; index: number; count: number }
    | null;
}

/** "Você escolhe": a one_of_three group still without a choice. For the "Agora", it is a todo. */
export interface ChoiceEntry<T> {
  kind: 'choice';
  id: string;
  status: 'todo';
  scheduledAt: string;
  choiceDay: ChoiceDay;
  title: string;
  /** The options still open, in the guardians' order. */
  options: T[];
}

export type ChildDayEntry<T> = OccurrenceEntry<T> | ChoiceEntry<T>;

const timeOf = (entry: { scheduledAt: string }) => new Date(entry.scheduledAt).getTime();

/**
 * The child's day with the groups applied, sorted by time (and, at the same time, by the order of
 * each group):
 * - an option set aside by a choice ('not_chosen') is not shown;
 * - the options of a one_of_three without a choice become one "Você escolhe" entry; once chosen, the
 *   chosen one is a normal entry, with "Trocar" while it has not started;
 * - an order group keeps each task as an entry, in the order of the day.
 * The entries carry status and scheduledAt, so pickNowOccurrence, groupByPeriod and dayProgress
 * read them as they read occurrences: the "Agora" considers the choice and the order.
 */
export function arrangeChildDay<T extends OccurrenceListItem>(occurrences: readonly T[], choiceDays: readonly ChoiceDay[]): ChildDayEntry<T>[] {
  const dayOf = (item: T) => choiceDays.find((choiceDay) => choiceDay.groupId === item.task.choiceGroupId && choiceDay.day === item.day) ?? null;
  const ranked: { entry: ChildDayEntry<T>; rank: number }[] = [];
  const pending = new Map<string, { choiceDay: ChoiceDay; options: T[] }>();
  const orderGroups = new Map<string, { choiceDay: ChoiceDay; items: T[] }>();

  for (const item of occurrences) {
    if (item.status === 'canceled' && item.canceledReason === 'not_chosen') continue;
    const choiceDay = dayOf(item);
    if (choiceDay?.group.kind === 'one_of_three' && !choiceDay.chosenOccurrenceId && !choiceDay.closedAt) {
      if (item.status === 'canceled') continue;
      const group = pending.get(choiceDay.id) ?? { choiceDay, options: [] };
      group.options.push(item);
      pending.set(choiceDay.id, group);
      continue;
    }
    if (choiceDay?.group.kind === 'order') {
      const group = orderGroups.get(choiceDay.id) ?? { choiceDay, items: [] };
      group.items.push(item);
      orderGroups.set(choiceDay.id, group);
      continue;
    }
    const chosen = choiceDay?.group.kind === 'one_of_three' && choiceDay.chosenOccurrenceId === item.id;
    ranked.push({
      rank: 0,
      entry: {
        kind: 'occurrence',
        id: item.id,
        status: item.status,
        scheduledAt: item.scheduledAt,
        occurrence: item,
        group: chosen
          ? { kind: 'one_of_three', choiceDay, title: choiceDay.group.title, canChange: item.status === 'todo' && !choiceDay.closedAt }
          : null,
      },
    });
  }

  for (const { choiceDay, options } of pending.values()) {
    if (options.length === 0) continue;
    const sorted = [...options].sort((a, b) => positionOf(a) - positionOf(b));
    const earliest = Math.min(...sorted.map((option) => timeOf(option)));
    ranked.push({
      rank: 0,
      entry: {
        kind: 'choice',
        id: choiceDay.id,
        status: 'todo',
        scheduledAt: new Date(earliest).toISOString(),
        choiceDay,
        title: choiceDay.group.title,
        options: sorted,
      },
    });
  }

  for (const { choiceDay, items } of orderGroups.values()) {
    const ordered = orderedOptions(choiceDay, items);
    ordered.forEach((item, index) =>
      ranked.push({
        rank: index,
        entry: {
          kind: 'occurrence',
          id: item.id,
          status: item.status,
          scheduledAt: item.scheduledAt,
          occurrence: item,
          group: { kind: 'order', choiceDay, title: choiceDay.group.title, index, count: ordered.length },
        },
      }),
    );
  }

  // Stable: at the same time, the order of each group decides (the core's sorts are stable too).
  return ranked.sort((a, b) => timeOf(a.entry) - timeOf(b.entry) || a.rank - b.rank).map(({ entry }) => entry);
}

// The guardians' week ------------------------------------------------------------------------------

/**
 * The occurrences that count in the week's summary: an option set aside by a choice is not one, and
 * a one_of_three still without a choice counts once (its first option), as the child sees it.
 */
export function countableOccurrences<T extends OccurrenceListItem>(occurrences: readonly T[], choiceDays: readonly ChoiceDay[]): T[] {
  const seen = new Set<string>();
  const open = (item: T) =>
    choiceDays.find(
      (choiceDay) =>
        choiceDay.groupId === item.task.choiceGroupId &&
        choiceDay.day === item.day &&
        choiceDay.group.kind === 'one_of_three' &&
        !choiceDay.chosenOccurrenceId &&
        !choiceDay.closedAt,
    );
  return [...occurrences]
    .sort((a, b) => positionOf(a) - positionOf(b))
    .filter((item) => {
      if (item.status === 'canceled' && item.canceledReason === 'not_chosen') return false;
      const choiceDay = open(item);
      if (!choiceDay || item.status === 'canceled') return true;
      if (seen.has(choiceDay.id)) return false;
      seen.add(choiceDay.id);
      return true;
    });
}
