import { describe, expect, it } from 'vitest';
import { addDays, dayOfWeek, isLocalDate } from './local-date';
import { occurrenceDatesBetween, type TaskSchedule } from './recurrence';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const daily: TaskSchedule = { daysOfWeek: EVERY_DAY, timeOfDay: '20:00', dueDate: null, status: 'active' };

describe('local dates', () => {
  it('validates real calendar dates', () => {
    expect(isLocalDate('2028-02-29')).toBe(true);
    expect(isLocalDate('2026-02-29')).toBe(false);
    expect(isLocalDate('2026-2-1')).toBe(false);
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('gives the day of week with 0 = Sunday', () => {
    expect(dayOfWeek('2026-12-20')).toBe(0);
    expect(dayOfWeek('2026-12-26')).toBe(6);
  });
});

describe('occurrenceDatesBetween', () => {
  it('lists the matching days, both ends included', () => {
    // 2026-12-14 is a Monday.
    const weekdays: TaskSchedule = { ...daily, daysOfWeek: [1, 3, 5] };
    expect(occurrenceDatesBetween(weekdays, '2026-12-14', '2026-12-20')).toEqual([
      '2026-12-14',
      '2026-12-16',
      '2026-12-18',
    ]);
  });

  it('crosses a month and a year', () => {
    const sundays: TaskSchedule = { ...daily, daysOfWeek: [0] };
    expect(occurrenceDatesBetween(sundays, '2026-12-25', '2027-01-10')).toEqual([
      '2026-12-27',
      '2027-01-03',
      '2027-01-10',
    ]);
  });

  it('a one-off task appears only on its due date', () => {
    const oneOff: TaskSchedule = { ...daily, dueDate: '2026-12-18' };
    expect(occurrenceDatesBetween(oneOff, '2026-12-14', '2026-12-20')).toEqual(['2026-12-18']);
    expect(occurrenceDatesBetween(oneOff, '2026-12-19', '2026-12-25')).toEqual([]);
  });

  it('a paused or canceled task has no dates', () => {
    expect(occurrenceDatesBetween({ ...daily, status: 'paused' }, '2026-12-14', '2026-12-20')).toEqual([]);
    expect(occurrenceDatesBetween({ ...daily, status: 'canceled' }, '2026-12-14', '2026-12-20')).toEqual([]);
  });

  it('returns nothing when from is after to', () => {
    expect(occurrenceDatesBetween(daily, '2026-12-20', '2026-12-14')).toEqual([]);
  });

  it('throws on an invalid date', () => {
    expect(() => occurrenceDatesBetween(daily, '2026-13-01', '2026-12-20')).toThrow(RangeError);
  });

  it('scenario A: changing the time on Thursday keeps Wednesday and Thursday from the recurrence', () => {
    // 2026-12-16 is a Wednesday and 2026-12-17 a Thursday.
    const before = daily;
    const after: TaskSchedule = { ...daily, timeOfDay: '19:00' };
    const expected = ['2026-12-16', '2026-12-17'];

    expect(occurrenceDatesBetween(before, '2026-12-16', '2026-12-17')).toEqual(expected);
    expect(occurrenceDatesBetween(after, '2026-12-16', '2026-12-17')).toEqual(expected);
    // The time is task data, not part of the dates.
    expect(after.timeOfDay).toBe('19:00');
  });
});
