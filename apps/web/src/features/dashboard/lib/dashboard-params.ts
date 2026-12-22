import { isLocalDate, weekStartOf, type LocalDate } from '@hackathon/core';

// The dashboard keeps the child and the week in the URL (?child=…&week=2026-12-21), as /tasks keeps
// its filters: a link opens the same view, and the browser's back button returns to the last one.

export interface DashboardParams {
  /** Null: every child (the "Todos" tab). */
  childId: string | null;
  /** The Monday of the week shown. Null: the current week of the family. */
  week: LocalDate | null;
}

interface ReadableParams {
  get(name: string): string | null;
}

/** Reads the URL. An invalid week is the current one; any day of a week means its Monday. */
export function readDashboardParams(params: ReadableParams): DashboardParams {
  const week = params.get('week')?.trim() ?? '';
  return {
    childId: params.get('child')?.trim() || null,
    week: isLocalDate(week) ? weekStartOf(week) : null,
  };
}

/** The query string ("?child=…&week=…"), leaving the defaults out; "" when both are the default. */
export function dashboardQuery({ childId, week }: DashboardParams): string {
  const params = new URLSearchParams();
  if (childId) params.set('child', childId);
  if (week) params.set('week', week);
  const query = params.toString();
  return query ? `?${query}` : '';
}
