import { describe, expect, it } from 'vitest';
import { dayTitle, weekRangeLabel } from './week-labels';

describe('weekRangeLabel', () => {
  it('in one month', () => {
    expect(weekRangeLabel('2026-12-21', 2026)).toBe('21 a 27 de dezembro');
  });

  it('across two months', () => {
    expect(weekRangeLabel('2026-11-30', 2026)).toBe('30 de novembro a 6 de dezembro');
  });

  it('across the turn of the year, with both years', () => {
    expect(weekRangeLabel('2026-12-28', 2026)).toBe('28 de dezembro de 2026 a 3 de janeiro de 2027');
  });

  it('with the year when the week is not in the current one', () => {
    expect(weekRangeLabel('2025-12-15', 2026)).toBe('15 a 21 de dezembro de 2025');
  });
});

describe('dayTitle', () => {
  it('is the short day name and the date', () => {
    expect(dayTitle('2026-12-21')).toBe('Seg, 21/12');
    expect(dayTitle('2027-01-03')).toBe('Dom, 03/01');
  });
});
