import { describe, expect, it } from 'vitest';
import type { OccurrenceStatus } from './occurrence-status';
import {
  plannedOccurrences,
  summaryGroupOf,
  weekDates,
  weekDays,
  weekStartOf,
  weekSummary,
  type PlannableTask,
  type RecordedOccurrence,
} from './week';

const task = (overrides: Partial<PlannableTask> = {}): PlannableTask => ({
  id: 'task-1',
  childId: 'child-1',
  title: 'Escovar os dentes',
  icon: 'tooth',
  category: 'self_care',
  daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
  timeOfDay: '08:00',
  dueDate: null,
  status: 'active',
  ...overrides,
});

const recorded = (day: string, status: OccurrenceStatus, time = '11:00:00Z'): RecordedOccurrence => ({
  day,
  scheduledAt: `${day}T${time}`,
  status,
});

describe('weekStartOf', () => {
  it('is the Monday of the week, for every day from Monday to Sunday', () => {
    for (const day of weekDates('2026-12-21')) expect(weekStartOf(day)).toBe('2026-12-21');
  });

  it('Sunday belongs to the week before it', () => {
    expect(weekStartOf('2026-12-27')).toBe('2026-12-21');
    expect(weekStartOf('2026-12-28')).toBe('2026-12-28');
  });

  it('crosses the turn of the year', () => {
    expect(weekStartOf('2027-01-01')).toBe('2026-12-28');
    expect(weekDates('2026-12-28')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });
});

describe('weekSummary', () => {
  it('counts each group and leaves canceled out', () => {
    const statuses: OccurrenceStatus[] = [
      'done',
      'done',
      'awaiting_confirmation',
      'todo',
      'in_progress',
      'paused',
      'in_review',
      'not_done',
      'canceled',
    ];
    expect(weekSummary(statuses.map((status) => ({ status })))).toEqual({
      done: 2,
      awaitingConfirmation: 1,
      pending: 4,
      notDone: 1,
    });
  });

  it('is all zeros for an empty week', () => {
    expect(weekSummary([])).toEqual({ done: 0, awaitingConfirmation: 0, pending: 0, notDone: 0 });
  });

  it('gives each status its group', () => {
    expect(summaryGroupOf('in_review')).toBe('pending');
    expect(summaryGroupOf('canceled')).toBeNull();
  });
});

describe('plannedOccurrences', () => {
  it('follows the recurrence, by day and then time', () => {
    const planned = plannedOccurrences(
      [task({ id: 'night', title: 'Dormir', timeOfDay: '21:00', daysOfWeek: [1, 3] }), task({ id: 'morning', daysOfWeek: [3] })],
      '2026-12-21',
      '2026-12-27',
    );
    expect(planned.map((item) => [item.day, item.taskId])).toEqual([
      ['2026-12-21', 'night'],
      ['2026-12-23', 'morning'],
      ['2026-12-23', 'night'],
    ]);
    expect(planned[0]).toMatchObject({ childId: 'child-1', timeOfDay: '21:00', task: { title: 'Dormir', icon: 'tooth', category: 'self_care' } });
  });

  it('a paused or canceled task plans nothing', () => {
    expect(plannedOccurrences([task({ status: 'paused' }), task({ status: 'canceled' })], '2026-12-21', '2026-12-27')).toEqual([]);
  });

  it('a one-off task plans only its date', () => {
    const planned = plannedOccurrences([task({ daysOfWeek: [], dueDate: '2026-12-24' })], '2026-12-21', '2026-12-27');
    expect(planned.map((item) => item.day)).toEqual(['2026-12-24']);
  });
});

describe('weekDays', () => {
  const start = '2026-12-21';

  it('up to today: the recorded occurrences; after today: the plan of the active tasks', () => {
    const days = weekDays({
      start,
      today: '2026-12-23',
      occurrences: [recorded('2026-12-21', 'done'), recorded('2026-12-23', 'todo'), recorded('2026-12-24', 'todo')],
      tasks: [task()],
    });
    expect(days.map((day) => [day.date, day.isToday, day.isFuture, day.entries.map((entry) => entry.kind)])).toEqual([
      ['2026-12-21', false, false, ['recorded']],
      // Nothing recorded on Tuesday: no plan for a past day.
      ['2026-12-22', false, false, []],
      ['2026-12-23', true, false, ['recorded']],
      // The occurrence recorded for Thursday is not used: future days are calculated.
      ['2026-12-24', false, true, ['planned']],
      ['2026-12-25', false, true, ['planned']],
      ['2026-12-26', false, true, ['planned']],
      ['2026-12-27', false, true, ['planned']],
    ]);
  });

  it('sorts a day by scheduled time and leaves canceled out', () => {
    const late = recorded(start, 'todo', '22:00:00Z');
    const early = recorded(start, 'done', '10:00:00Z');
    const [monday] = weekDays({ start, today: start, occurrences: [late, recorded(start, 'canceled'), early], tasks: [] });
    expect(monday?.entries).toEqual([
      { kind: 'recorded', occurrence: early },
      { kind: 'recorded', occurrence: late },
    ]);
  });

  it('a past week has no plan; a future week is all plan', () => {
    const past = weekDays({ start, today: '2027-01-05', occurrences: [], tasks: [task()] });
    expect(past.every((day) => !day.isFuture && day.entries.length === 0)).toBe(true);
    const future = weekDays({ start, today: '2026-12-15', occurrences: [recorded(start, 'todo')], tasks: [task()] });
    expect(future.every((day) => day.isFuture && day.entries.length === 1 && day.entries[0]?.kind === 'planned')).toBe(true);
  });

  it('a paused task does not plan the future days', () => {
    const days = weekDays({ start, today: '2026-12-21', occurrences: [], tasks: [task({ status: 'paused' })] });
    expect(days.flatMap((day) => day.entries)).toEqual([]);
  });
});
