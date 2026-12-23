import { describe, expect, it } from 'vitest';
import { TASK_ICON_KEYS, TASK_ICON_NAMES, taskIconName } from '@/lib/task-icon';

describe('task icons on the web', () => {
  it('every key of the picker has an accessible name in Portuguese', () => {
    for (const key of TASK_ICON_KEYS) expect(TASK_ICON_NAMES[key]).toMatch(/\S/);
  });

  it('draws the shared icon of the key, or of the category for an unknown key', () => {
    expect(taskIconName({ icon: 'backpack', category: 'home' })).toBe('backpack');
    expect(taskIconName({ icon: 'rocket', category: 'leisure' })).toBe('ball');
    expect(taskIconName({ icon: 'toString', category: 'home' })).toBe('house');
  });
});
