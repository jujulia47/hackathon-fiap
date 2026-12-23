import type { TaskCategory } from '@hackathon/core';

import type { IconName } from '@/components/icons/icon-data';

/** The icon of each task category. */
export const CATEGORY_ICONS: Record<TaskCategory, IconName> = {
  home: 'house',
  school: 'book',
  self_care: 'toothbrush',
  family: 'family',
  leisure: 'sun',
};

/**
 * tasks.icon keys (the web's picker) that have a drawing in the Design System set. The other keys
 * (broom, plant, ball, heart, shower, paw, coin, cart, pan) have none yet: they fall back to the
 * category icon.
 */
const TASK_ICONS: Partial<Record<string, IconName>> = {
  backpack: 'backpack',
  book: 'book',
  tooth: 'toothbrush',
  bed: 'bed',
  house: 'house',
  shirt: 'shirt',
  plate: 'plate',
  clock: 'clock',
  moon: 'moon',
  calendar: 'calendar',
};

/** The task's own icon when the set has it; otherwise its category's. */
export function taskIconName(task: { icon: string; category: TaskCategory }): IconName {
  return (Object.hasOwn(TASK_ICONS, task.icon) ? TASK_ICONS[task.icon] : undefined) ?? CATEGORY_ICONS[task.category];
}
