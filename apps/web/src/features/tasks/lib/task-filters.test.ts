import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TASK_FILTERS,
  readTaskFilters,
  statusesOf,
  taskFiltersQuery,
} from '@/features/tasks/lib/task-filters';

const read = (query: string) => readTaskFilters(new URLSearchParams(query));

describe('task filters in the URL', () => {
  it('no parameters: every child, every category, active and paused', () => {
    expect(read('')).toEqual(DEFAULT_TASK_FILTERS);
    expect(statusesOf(read('').situation)).toEqual(['active', 'paused']);
  });

  it('reads the child, the category and the canceled situation', () => {
    const filters = read('child=child-1&category=school&status=canceled');
    expect(filters).toEqual({ childId: 'child-1', category: 'school', situation: 'canceled' });
    expect(statusesOf(filters.situation)).toEqual(['canceled']);
  });

  it('unknown or empty values fall back to the defaults', () => {
    expect(read('child=&category=garden&status=deleted')).toEqual(DEFAULT_TASK_FILTERS);
    expect(read('category=constructor').category).toBeNull();
  });

  it('writes only what differs from the default, and reads back the same filters', () => {
    expect(taskFiltersQuery(DEFAULT_TASK_FILTERS)).toBe('');
    const filters = { childId: 'child-2', category: 'self_care', situation: 'canceled' } as const;
    const query = taskFiltersQuery(filters);
    expect(query).toBe('?child=child-2&category=self_care&status=canceled');
    expect(read(query.slice(1))).toEqual(filters);
  });
});
