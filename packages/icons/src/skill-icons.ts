import type { SkillResult } from '@hackathon/core';

import type { IconName } from '../generated/icons';
import { isTaskIconKey, TASK_ICONS } from './task-icons';

/** The icon keys stored in skills.icon for the default skills (one per skill key), and what each draws. */
export const SKILL_ICONS = {
  self_care: 'heart',
  organization: 'backpack',
  home: 'house',
  school: 'book',
  time: 'clock',
  money: 'coin',
} as const satisfies Record<string, IconName>;

export type SkillIconKey = keyof typeof SKILL_ICONS;

/**
 * A skill's icon: a default skill's key, else a task icon key (a family's own skill may use one),
 * else the star.
 */
export function skillIconName(icon: string): IconName {
  if (Object.hasOwn(SKILL_ICONS, icon)) return SKILL_ICONS[icon as SkillIconKey];
  return isTaskIconKey(icon) ? TASK_ICONS[icon] : 'star';
}

/**
 * The icon of each mark of a footprint (B5-2): the foot for alone, the bell for with a reminder,
 * the hand for with help. A not done footprint has none: it shows as an empty outline.
 */
export const MARK_ICONS: Record<Exclude<SkillResult, 'not_done'>, IconName> = {
  independent: 'footprint',
  reminded: 'bell',
  helped: 'hand',
};
