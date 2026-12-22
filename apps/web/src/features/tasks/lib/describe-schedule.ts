import type { Task } from '@hackathon/core';
import { messages } from '@/messages/pt-BR';

const text = messages.tasks.schedule;

export type TaskScheduleFields = Pick<Task, 'daysOfWeek' | 'timeOfDay' | 'dueDate'>;

const WEEKDAYS = [1, 2, 3, 4, 5];
const WEEKEND = [0, 6];

// The week read in Brazil starts on Monday: Sunday (0) goes last.
const mondayFirst = (day: number) => (day + 6) % 7;

const sameDays = (days: readonly number[], expected: readonly number[]) =>
  days.length === expected.length && expected.every((day) => days.includes(day));

/** "Seg", "Seg e Qua", "Seg, Qua e Sex". */
function listDays(days: readonly number[]): string {
  const names = [...new Set(days)].sort((a, b) => mondayFirst(a) - mondayFirst(b)).map((day) => text.dayNames[day]);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} ${text.and} ${names.at(-1)}`;
}

/** "15/01", or "15/01/2027" when the date is not in the current year. */
function formatDueDate(dueDate: string, currentYear: number): string {
  const [year, month, day] = dueDate.split('-');
  return Number(year) === currentYear ? `${day}/${month}` : `${day}/${month}/${year}`;
}

/**
 * When the task happens, in one line: "Todos os dias às 20:00", "Dias úteis às 07:30",
 * "Seg, Qua e Sex às 18:00", "Fins de semana às 10:00" or "Única · 15/01 às 18:00".
 * currentYear is the year of today in the family's timezone.
 */
export function describeSchedule(task: TaskScheduleFields, currentYear: number): string {
  const time = task.timeOfDay;
  if (task.dueDate) return text.once(formatDueDate(task.dueDate, currentYear), time);
  const days = task.daysOfWeek;
  if (new Set(days).size === 7) return text.everyDay(time);
  if (sameDays(days, WEEKDAYS)) return text.weekdays(time);
  if (sameDays(days, WEEKEND)) return text.weekends(time);
  return text.someDays(listDays(days), time);
}
