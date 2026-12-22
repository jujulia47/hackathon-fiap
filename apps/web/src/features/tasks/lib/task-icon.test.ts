import { describe, expect, it } from 'vitest';
import { FamilyIcon } from '@/components/icons';
import { BackpackIcon, BallIcon, BookIcon } from '@/features/tasks/components/task-icons';
import { CATEGORY_ICONS, taskIcon } from '@/features/tasks/lib/task-icon';

describe('taskIcon', () => {
  it('a key the web knows: the task icon', () => {
    expect(taskIcon({ icon: 'backpack', category: 'home' })).toBe(BackpackIcon);
  });

  it('an unknown key falls back to the category icon', () => {
    expect(taskIcon({ icon: 'rocket', category: 'leisure' })).toBe(BallIcon);
    expect(taskIcon({ icon: '', category: 'school' })).toBe(BookIcon);
    expect(taskIcon({ icon: 'gift', category: 'family' })).toBe(FamilyIcon);
  });

  it('keys inherited from Object are not icons', () => {
    expect(taskIcon({ icon: 'constructor', category: 'self_care' })).toBe(CATEGORY_ICONS.self_care);
    expect(taskIcon({ icon: 'toString', category: 'home' })).toBe(CATEGORY_ICONS.home);
  });
});
