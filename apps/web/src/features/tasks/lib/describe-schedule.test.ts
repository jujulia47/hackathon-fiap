import { describe, expect, it } from 'vitest';
import { describeSchedule } from '@/features/tasks/lib/describe-schedule';

const recurring = (daysOfWeek: number[], timeOfDay: string) => ({ daysOfWeek, timeOfDay, dueDate: null });

describe('describeSchedule', () => {
  it('every day', () => {
    expect(describeSchedule(recurring([0, 1, 2, 3, 4, 5, 6], '20:00'), 2026)).toBe('Todos os dias às 20:00');
  });

  it('weekdays, in any order', () => {
    expect(describeSchedule(recurring([5, 1, 3, 2, 4], '07:30'), 2026)).toBe('Dias úteis às 07:30');
  });

  it('weekends', () => {
    expect(describeSchedule(recurring([6, 0], '10:00'), 2026)).toBe('Fins de semana às 10:00');
  });

  it('loose days, Monday first and Sunday last', () => {
    expect(describeSchedule(recurring([5, 1, 3], '18:00'), 2026)).toBe('Seg, Qua e Sex às 18:00');
    expect(describeSchedule(recurring([0, 2], '09:00'), 2026)).toBe('Ter e Dom às 09:00');
    expect(describeSchedule(recurring([4], '16:15'), 2026)).toBe('Qui às 16:15');
  });

  it('weekdays plus Saturday is not "Dias úteis"', () => {
    expect(describeSchedule(recurring([1, 2, 3, 4, 5, 6], '08:00'), 2026)).toBe('Seg, Ter, Qua, Qui, Sex e Sáb às 08:00');
  });

  it('one-off in the current year: day and month', () => {
    expect(describeSchedule({ daysOfWeek: [], timeOfDay: '18:00', dueDate: '2026-01-15' }, 2026)).toBe('Única · 15/01 às 18:00');
  });

  it('one-off in another year: with the year', () => {
    expect(describeSchedule({ daysOfWeek: [], timeOfDay: '18:00', dueDate: '2027-01-15' }, 2026)).toBe(
      'Única · 15/01/2027 às 18:00',
    );
  });
});
