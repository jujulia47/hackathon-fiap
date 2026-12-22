import { TASK_CATEGORIES, type TaskCategory, type TaskStatus } from '@hackathon/core';

// The filters of /tasks live in the URL (?child=…&category=…&status=canceled), so a link can be
// shared and the browser's back button returns to the previous tab or filter.

export const TASK_SITUATIONS = ['open', 'canceled'] as const;
export type TaskSituation = (typeof TASK_SITUATIONS)[number];

export interface TaskListFilters {
  /** Null: every child (the "Todos" tab). */
  childId: string | null;
  /** Null: every category. */
  category: TaskCategory | null;
  /** open (the default): active and paused. */
  situation: TaskSituation;
}

export const DEFAULT_TASK_FILTERS: TaskListFilters = { childId: null, category: null, situation: 'open' };

interface ReadableParams {
  get(name: string): string | null;
}

const isCategory = (value: string | null): value is TaskCategory =>
  value !== null && (TASK_CATEGORIES as readonly string[]).includes(value);

/** Reads the filters from the URL. A missing or unknown value falls back to its default. */
export function readTaskFilters(params: ReadableParams): TaskListFilters {
  const childId = params.get('child')?.trim() || null;
  const category = params.get('category');
  return {
    childId,
    category: isCategory(category) ? category : null,
    situation: params.get('status') === 'canceled' ? 'canceled' : 'open',
  };
}

/** The query string of the filters ("?child=…"), leaving defaults out; "" when every filter is the default. */
export function taskFiltersQuery(filters: TaskListFilters): string {
  const params = new URLSearchParams();
  if (filters.childId) params.set('child', filters.childId);
  if (filters.category) params.set('category', filters.category);
  if (filters.situation === 'canceled') params.set('status', 'canceled');
  const query = params.toString();
  return query ? `?${query}` : '';
}

/** The task statuses a situation shows. */
export function statusesOf(situation: TaskSituation): TaskStatus[] {
  return situation === 'canceled' ? ['canceled'] : ['active', 'paused'];
}
