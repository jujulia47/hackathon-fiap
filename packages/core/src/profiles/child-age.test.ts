import { describe, expect, it } from 'vitest';
import { ageInYears, checkBirthMonth, suggestModeForAge } from './child-age';

const TODAY = '2026-12-21';

describe('ageInYears', () => {
  it('counts whole years by month: the birth month already counts as the birthday', () => {
    expect(ageInYears('2014-12-01', TODAY)).toBe(12);
    expect(ageInYears('2015-01-01', TODAY)).toBe(11);
    expect(ageInYears('2018-06-01', TODAY)).toBe(8);
  });

  it('ignores the day of the birth month', () => {
    expect(ageInYears('2014-12-31', TODAY)).toBe(12);
  });

  it('refuses an invalid date', () => {
    expect(() => ageInYears('2014-13-01', TODAY)).toThrow(RangeError);
  });
});

describe('suggestModeForAge', () => {
  it('11 years: child', () => {
    expect(suggestModeForAge('2015-01-01', TODAY)).toBe('child');
    expect(suggestModeForAge('2015-12-01', TODAY)).toBe('child');
  });

  it('12 years: teen, already in the month of the birthday', () => {
    expect(suggestModeForAge('2014-12-01', TODAY)).toBe('teen');
    expect(suggestModeForAge('2014-11-01', TODAY)).toBe('teen');
  });

  it('turns teen on the first day of the birthday month', () => {
    expect(suggestModeForAge('2015-01-01', '2026-12-31')).toBe('child');
    expect(suggestModeForAge('2015-01-01', '2027-01-01')).toBe('teen');
  });
});

describe('checkBirthMonth', () => {
  it('accepts 5 and 18 years', () => {
    expect(checkBirthMonth('2021-12-01', TODAY)).toBeNull();
    expect(checkBirthMonth('2008-01-01', TODAY)).toBeNull();
  });

  it('refuses a future month, under 5 and over 18', () => {
    expect(checkBirthMonth('2027-01-01', TODAY)).toBe('future');
    expect(checkBirthMonth('2022-01-01', TODAY)).toBe('too_young');
    expect(checkBirthMonth('2007-12-01', TODAY)).toBe('too_old');
  });

  it('the current month is not the future', () => {
    expect(checkBirthMonth('2026-12-01', TODAY)).toBe('too_young');
  });
});
