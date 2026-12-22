// Days of the week in the task form: Monday first (as the week is read in Brazil), plus the
// shortcuts that set several days at once. Days are 0 = Sunday ... 6 = Saturday, as in the core.

/** The order of the checkboxes: Monday to Sunday. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const DAY_SHORTCUTS = {
  everyDay: [0, 1, 2, 3, 4, 5, 6],
  weekdays: [1, 2, 3, 4, 5],
  weekends: [0, 6],
} as const satisfies Record<string, readonly number[]>;

export type DayShortcut = keyof typeof DAY_SHORTCUTS;

export const DAY_SHORTCUT_NAMES = Object.keys(DAY_SHORTCUTS) as DayShortcut[];

/** The days of a shortcut, as a new array. */
export const shortcutDays = (shortcut: DayShortcut): number[] => [...DAY_SHORTCUTS[shortcut]];

/** The shortcut the days match exactly, if any (its button shows as pressed). */
export function activeShortcut(days: readonly number[]): DayShortcut | null {
  const chosen = new Set(days);
  return (
    DAY_SHORTCUT_NAMES.find((name) => {
      const expected = DAY_SHORTCUTS[name];
      return expected.length === chosen.size && expected.every((day) => chosen.has(day));
    }) ?? null
  );
}

/** Checks or unchecks one day; the result is sorted. */
export function toggleDay(days: readonly number[], day: number, checked: boolean): number[] {
  const next = new Set(days);
  if (checked) next.add(day);
  else next.delete(day);
  return [...next].sort((a, b) => a - b);
}
