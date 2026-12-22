// The week of the guardians' dashboard: Monday to Sunday, in the family's local dates. Past days and
// today show the occurrences the database recorded; future days are calculated from the routine of
// the active tasks (ADR-005), never written.
import { addDays, compareLocalDates, dayOfWeek, type LocalDate } from './local-date';
import type { OccurrenceStatus } from './occurrence-status';
import { occurrenceDatesBetween, type TaskSchedule } from './recurrence';
import type { TaskCategory } from './task-repository';

/** The Monday of the week of the date (the week read in Brazil starts on Monday). */
export function weekStartOf(date: LocalDate): LocalDate {
  // dayOfWeek: 0 = Sunday ... 6 = Saturday. Sunday is the last day of the week before it.
  const sinceMonday = (dayOfWeek(date) + 6) % 7;
  return addDays(date, -sinceMonday);
}

/** The seven dates of the week that starts on `start`, Monday to Sunday. */
export function weekDates(start: LocalDate): LocalDate[] {
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

// Summary -------------------------------------------------------------------------------------------

/** The groups of the summary, in the order the screens show them. */
export const WEEK_SUMMARY_GROUPS = ['done', 'awaitingConfirmation', 'pending', 'notDone'] as const;
export type WeekSummaryGroup = (typeof WEEK_SUMMARY_GROUPS)[number];
export type WeekSummary = Record<WeekSummaryGroup, number>;

const GROUP_OF_STATUS: Record<OccurrenceStatus, WeekSummaryGroup | null> = {
  done: 'done',
  awaiting_confirmation: 'awaitingConfirmation',
  todo: 'pending',
  in_progress: 'pending',
  paused: 'pending',
  in_review: 'pending',
  not_done: 'notDone',
  // A canceled occurrence was taken out of the routine: it does not count.
  canceled: null,
};

/** The summary group of a status; null for canceled, which the summary leaves out. */
export function summaryGroupOf(status: OccurrenceStatus): WeekSummaryGroup | null {
  return GROUP_OF_STATUS[status];
}

/** How many occurrences are in each group. Canceled ones are left out. */
export function weekSummary(occurrences: readonly { status: OccurrenceStatus }[]): WeekSummary {
  const summary: WeekSummary = { done: 0, awaitingConfirmation: 0, pending: 0, notDone: 0 };
  for (const { status } of occurrences) {
    const group = summaryGroupOf(status);
    if (group) summary[group] += 1;
  }
  return summary;
}

// Planned occurrences -------------------------------------------------------------------------------

/** What the plan needs from a task. */
export interface PlannableTask extends TaskSchedule {
  id: string;
  childId: string;
  title: string;
  icon: string;
  category: TaskCategory;
}

/** An occurrence the routine will create on a future day. Calculated, never stored. */
export interface PlannedOccurrence {
  taskId: string;
  childId: string;
  day: LocalDate;
  /** "HH:mm", from the task. */
  timeOfDay: string;
  task: { title: string; icon: string; category: TaskCategory };
}

/** The occurrences the active tasks will have from `from` to `to`, by day and then time. */
export function plannedOccurrences(tasks: readonly PlannableTask[], from: LocalDate, to: LocalDate): PlannedOccurrence[] {
  const planned = tasks.flatMap((task) =>
    // occurrenceDatesBetween already leaves out paused and canceled tasks.
    occurrenceDatesBetween(task, from, to).map((day) => ({
      taskId: task.id,
      childId: task.childId,
      day,
      timeOfDay: task.timeOfDay,
      task: { title: task.title, icon: task.icon, category: task.category },
    })),
  );
  return planned.sort(
    (a, b) => compareLocalDates(a.day, b.day) || a.timeOfDay.localeCompare(b.timeOfDay) || a.task.title.localeCompare(b.task.title),
  );
}

// Days ----------------------------------------------------------------------------------------------

/** What a recorded occurrence must have for the week. */
export interface RecordedOccurrence {
  day: LocalDate;
  /** ISO date-time. */
  scheduledAt: string;
  status: OccurrenceStatus;
}

export type WeekEntry<T extends RecordedOccurrence> =
  | { kind: 'recorded'; occurrence: T }
  | { kind: 'planned'; planned: PlannedOccurrence };

export interface WeekDay<T extends RecordedOccurrence> {
  date: LocalDate;
  isToday: boolean;
  /** After today: its entries are planned. */
  isFuture: boolean;
  entries: WeekEntry<T>[];
}

export interface WeekInput<T extends RecordedOccurrence> {
  /** The Monday of the week. */
  start: LocalDate;
  /** Today in the family's timezone. */
  today: LocalDate;
  /** Recorded occurrences; only those of past days and today are used. */
  occurrences: readonly T[];
  /** Tasks for the plan; only future days are planned. */
  tasks: readonly PlannableTask[];
}

/**
 * The seven days of the week. Up to today: the recorded occurrences, by scheduled time, without the
 * canceled ones (the summary leaves them out too). After today: the plan of the active tasks.
 */
export function weekDays<T extends RecordedOccurrence>({ start, today, occurrences, tasks }: WeekInput<T>): WeekDay<T>[] {
  const dates = weekDates(start);
  const end = dates[6] as LocalDate;
  const firstFuture = compareLocalDates(addDays(today, 1), start) > 0 ? addDays(today, 1) : start;
  const planned = compareLocalDates(firstFuture, end) <= 0 ? plannedOccurrences(tasks, firstFuture, end) : [];
  const byTime = (a: T, b: T) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt);

  return dates.map((date) => {
    const isFuture = compareLocalDates(date, today) > 0;
    const entries: WeekEntry<T>[] = isFuture
      ? planned.filter((item) => item.day === date).map((item) => ({ kind: 'planned', planned: item }))
      : occurrences
          .filter((occurrence) => occurrence.day === date && occurrence.status !== 'canceled')
          .sort(byTime)
          .map((occurrence) => ({ kind: 'recorded', occurrence }));
    return { date, isToday: date === today, isFuture, entries };
  });
}
