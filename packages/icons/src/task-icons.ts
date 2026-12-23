import type { TaskCategory } from '@hackathon/core';

import type { IconName } from '../generated/icons';

/** The icon of each task category: a task whose own icon key is unknown shows its category's. */
export const CATEGORY_ICONS: Record<TaskCategory, IconName> = {
  home: 'house',
  school: 'book',
  self_care: 'heart',
  family: 'family',
  leisure: 'ball',
};

/** The keys stored in tasks.icon, in the order of the web's picker, and the icon each one draws. */
export const TASK_ICONS = {
  backpack: 'backpack',
  book: 'book',
  tooth: 'toothbrush',
  bed: 'bed',
  broom: 'broom',
  plant: 'plant',
  ball: 'ball',
  heart: 'heart',
  house: 'house',
  shower: 'shower',
  shirt: 'shirt',
  plate: 'plate',
  paw: 'paw',
  clock: 'clock',
  moon: 'moon',
  coin: 'coin',
  cart: 'cart',
  pan: 'pan',
  calendar: 'calendar',
} as const satisfies Record<string, IconName>;

export type TaskIconKey = keyof typeof TASK_ICONS;

/** The keys in the picker's order. */
export const TASK_ICON_KEYS = Object.keys(TASK_ICONS) as TaskIconKey[];

export function isTaskIconKey(value: string): value is TaskIconKey {
  // Own keys only: "constructor" or "toString" are not icons.
  return Object.hasOwn(TASK_ICONS, value);
}

/** The task's own icon when its key is known; otherwise its category's. */
export function taskIconName(task: { icon: string; category: TaskCategory }): IconName {
  return isTaskIconKey(task.icon) ? TASK_ICONS[task.icon] : CATEGORY_ICONS[task.category];
}
