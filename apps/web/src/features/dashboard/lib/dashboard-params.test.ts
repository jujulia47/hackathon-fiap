import { describe, expect, it } from 'vitest';
import { dashboardQuery, readDashboardParams } from './dashboard-params';

const read = (query: string) => readDashboardParams(new URLSearchParams(query));

describe('dashboard params', () => {
  it('reads the child and the week', () => {
    expect(read('child=abc&week=2026-12-21')).toEqual({ childId: 'abc', week: '2026-12-21' });
  });

  it('any day of a week means its Monday', () => {
    expect(read('week=2026-12-24').week).toBe('2026-12-21');
  });

  it('a missing or invalid week is the current one', () => {
    expect(read('').week).toBeNull();
    expect(read('week=2026-02-30').week).toBeNull();
    expect(read('week=ontem').week).toBeNull();
  });

  it('writes back only what is not the default', () => {
    expect(dashboardQuery({ childId: null, week: null })).toBe('');
    expect(dashboardQuery({ childId: 'abc', week: '2026-12-21' })).toBe('?child=abc&week=2026-12-21');
    expect(read(dashboardQuery({ childId: 'abc', week: '2026-12-28' }).slice(1))).toEqual({ childId: 'abc', week: '2026-12-28' });
  });
});
