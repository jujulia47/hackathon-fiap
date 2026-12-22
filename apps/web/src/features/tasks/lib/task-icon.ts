import type { Task, TaskCategory } from '@hackathon/core';
import type { ComponentType } from 'react';
import { CalendarIcon, FamilyIcon, type IconProps } from '@/components/icons';
import {
  BackpackIcon,
  BallIcon,
  BedIcon,
  BookIcon,
  BroomIcon,
  CartIcon,
  ClockIcon,
  CoinIcon,
  HeartIcon,
  HouseIcon,
  MoonIcon,
  PanIcon,
  PawIcon,
  PlantIcon,
  PlateIcon,
  ShirtIcon,
  ShowerIcon,
  ToothIcon,
} from '@/features/tasks/components/task-icons';
import { messages } from '@/messages/pt-BR';

type Icon = ComponentType<IconProps>;

export const CATEGORY_ICONS: Record<TaskCategory, Icon> = {
  home: HouseIcon,
  school: BookIcon,
  self_care: HeartIcon,
  family: FamilyIcon,
  leisure: BallIcon,
};

/** The keys of tasks.icon the web draws. The icon picker (B2-9) offers these. */
export const TASK_ICONS = {
  backpack: BackpackIcon,
  book: BookIcon,
  tooth: ToothIcon,
  bed: BedIcon,
  broom: BroomIcon,
  plant: PlantIcon,
  ball: BallIcon,
  heart: HeartIcon,
  house: HouseIcon,
  shower: ShowerIcon,
  shirt: ShirtIcon,
  plate: PlateIcon,
  paw: PawIcon,
  clock: ClockIcon,
  moon: MoonIcon,
  coin: CoinIcon,
  cart: CartIcon,
  pan: PanIcon,
  calendar: CalendarIcon,
} satisfies Record<string, Icon>;

export type TaskIconKey = keyof typeof TASK_ICONS;

/** The keys in the picker's order. */
export const TASK_ICON_KEYS = Object.keys(TASK_ICONS) as TaskIconKey[];

/** Each icon's accessible name; the type makes a new key need its name. */
export const TASK_ICON_NAMES: Record<TaskIconKey, string> = messages.taskForm.iconNames;

export function isTaskIconKey(value: string): value is TaskIconKey {
  // Own keys only: "constructor" or "toString" are not icons.
  return Object.hasOwn(TASK_ICONS, value);
}

/** The task's own icon when the web knows its key; otherwise the icon of its category. */
export function taskIcon(task: Pick<Task, 'icon' | 'category'>): Icon {
  return isTaskIconKey(task.icon) ? TASK_ICONS[task.icon] : CATEGORY_ICONS[task.category];
}
