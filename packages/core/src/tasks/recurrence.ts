// Which local dates a task has an occurrence on. Dates are the family's local dates; turning them
// into instants with the timezone happens in the database.
import { addDays, compareLocalDates, dayOfWeek, type LocalDate } from './local-date';

export type TaskStatus = 'active' | 'paused' | 'canceled';

export interface TaskSchedule {
  /** 0 = Sunday ... 6 = Saturday. Ignored for one-off tasks. */
  daysOfWeek: readonly number[];
  /** "HH:mm". Task data only: it does not change which dates have an occurrence. */
  timeOfDay: string;
  /** Set for a one-off task, which only has an occurrence on this date. */
  dueDate?: LocalDate | null;
  status: TaskStatus;
}

/** Dates from `from` to `to`, both included, in ascending order. Throws on an invalid date. */
export function occurrenceDatesBetween(task: TaskSchedule, from: LocalDate, to: LocalDate): LocalDate[] {
  const empty = compareLocalDates(from, to) > 0;
  if (task.status !== 'active' || empty) return [];

  if (task.dueDate) {
    const inRange = compareLocalDates(task.dueDate, from) >= 0 && compareLocalDates(task.dueDate, to) <= 0;
    return inRange ? [task.dueDate] : [];
  }

  const days = new Set(task.daysOfWeek);
  const dates: LocalDate[] = [];
  for (let date = from; compareLocalDates(date, to) <= 0; date = addDays(date, 1)) {
    if (days.has(dayOfWeek(date))) dates.push(date);
  }
  return dates;
}
