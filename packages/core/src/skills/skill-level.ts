// Skill level from the latest finished occurrences of tasks that train the skill.
// It moves at most one level per calculation, and moving down wins over moving up.
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';
import type { Mark } from '../tasks/mark';

export const SKILL_LEVELS = ['with_help', 'with_reminder', 'independent'] as const;

export type SkillLevel = (typeof SKILL_LEVELS)[number];

export const INITIAL_SKILL_LEVEL: SkillLevel = 'with_help';

/** A done occurrence counts with its mark; a not_done one as not_done. Canceled ones are left out. */
export type SkillResult = Mark | 'not_done';

export interface SkillHistoryEntry {
  result: SkillResult;
  /** config.skillWeight.primary for the task's main skill, .secondary for a secondary one. */
  weight: number;
}

const LEVEL_OF_MARK: Record<Mark, SkillLevel> = {
  helped: 'with_help',
  reminded: 'with_reminder',
  independent: 'independent',
};

/** Tolerance for sums of fractional weights. */
const EPSILON = 1e-9;

const rank = (level: SkillLevel) => SKILL_LEVELS.indexOf(level);

/** The latest entries until their weight adds up to the window, or null if it never does. */
function windowOf(history: readonly SkillHistoryEntry[], windowWeight: number): SkillHistoryEntry[] | null {
  const window: SkillHistoryEntry[] = [];
  let total = 0;
  for (const entry of history) {
    window.push(entry);
    total += entry.weight;
    if (total >= windowWeight - EPSILON) return window;
  }
  return null;
}

function weightWhere(window: SkillHistoryEntry[], predicate: (result: SkillResult) => boolean): number {
  return window.reduce((sum, entry) => (predicate(entry.result) ? sum + entry.weight : sum), 0);
}

/**
 * @param history finished occurrences (done or not_done), most recent first.
 */
export function nextSkillLevel(
  current: SkillLevel,
  history: readonly SkillHistoryEntry[],
  config: RulesConfig = DEFAULT_RULES_CONFIG,
): SkillLevel {
  const window = windowOf(history, config.skillWindowWeight);
  if (!window) return current;

  const total = weightWhere(window, () => true);
  const currentRank = rank(current);

  const lower = SKILL_LEVELS[currentRank - 1];
  const notDoneShare = weightWhere(window, (result) => result === 'not_done') / total;
  if (lower && notDoneShare >= config.skillLevelDownShare - EPSILON) return lower;

  const upper = SKILL_LEVELS[currentRank + 1];
  if (upper) {
    const upShare =
      weightWhere(window, (result) => result !== 'not_done' && rank(LEVEL_OF_MARK[result]) > currentRank) /
      total;
    if (upShare >= config.skillLevelUpShare - EPSILON) return upper;
  }

  return current;
}
