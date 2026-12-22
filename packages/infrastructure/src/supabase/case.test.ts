import { describe, expect, it } from 'vitest';
import { camelizeKeys } from './case';

describe('camelizeKeys', () => {
  it('converts keys at every level and keeps the values', () => {
    expect(
      camelizeKeys({ current_version: 2, updated_by_name: 'Ana', task: { child_id: 'c1', days_of_week: [1, 2] }, steps: [{ step_text: 'a_b' }] }),
    ).toEqual({ currentVersion: 2, updatedByName: 'Ana', task: { childId: 'c1', daysOfWeek: [1, 2] }, steps: [{ stepText: 'a_b' }] });
  });

  it('leaves values that are not objects as they are', () => {
    expect(camelizeKeys('snake_case')).toBe('snake_case');
    expect(camelizeKeys(null)).toBeNull();
  });
});
