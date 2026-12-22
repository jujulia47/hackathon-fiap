import { describe, expect, it } from 'vitest';
import { activeShortcut, shortcutDays, toggleDay, WEEK_ORDER } from '@/features/tasks/lib/day-shortcuts';

describe('day shortcuts', () => {
  it('the checkboxes go from Monday to Sunday', () => {
    expect(WEEK_ORDER).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it('each shortcut sets its days', () => {
    expect(shortcutDays('everyDay')).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(shortcutDays('weekdays')).toEqual([1, 2, 3, 4, 5]);
    expect(shortcutDays('weekends')).toEqual([0, 6]);
  });

  it('a shortcut shows as active only when the days match it exactly', () => {
    expect(activeShortcut([5, 4, 3, 2, 1])).toBe('weekdays');
    expect(activeShortcut([6, 0])).toBe('weekends');
    expect(activeShortcut([0, 1, 2, 3, 4, 5, 6])).toBe('everyDay');
    expect(activeShortcut([1, 2, 3, 4, 5, 6])).toBeNull();
    expect(activeShortcut([])).toBeNull();
  });

  it('toggling a day keeps the list sorted and without repeats', () => {
    expect(toggleDay([5, 1], 3, true)).toEqual([1, 3, 5]);
    expect(toggleDay([1, 3], 3, true)).toEqual([1, 3]);
    expect(toggleDay([1, 3, 5], 3, false)).toEqual([1, 5]);
    // Weekdays plus Saturday and Sunday is every day.
    expect(activeShortcut(toggleDay(toggleDay(shortcutDays('weekdays'), 6, true), 0, true))).toBe('everyDay');
  });
});
