// "Meu progresso" (B5-2): each skill's level, the trail of its latest footprints and what is still
// missing to move up, on the child's phone and in the child's profile on the web. The database
// gives the footprints (list_skill_progress); the window and the "quanto falta" are worked out here,
// with the same rules as the level itself (nextSkillLevel): no points per mark, only autonomy.
import type { RepositoryResult } from '../errors/repository-errors';
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';
import type { Mark } from '../tasks/mark';
import type { ChildDayChannelStatus, ChildDaySubscription } from '../tasks/occurrence-repository';
import type { TaskCategory } from '../tasks/task-repository';
import { SKILL_LEVELS, nextSkillLevel, type SkillHistoryEntry, type SkillLevel, type SkillResult } from './skill-level';

/** One footprint of a skill's trail: a closed occurrence of a task that trains it. */
export interface TrailFootprint {
  id: string;
  occurrenceId: string;
  /** The mark of a done occurrence; not_done when it was not done (an empty outline, never red). */
  result: SkillResult;
  /** 1 on the task's primary skill, 0.5 on a secondary one (a smaller footprint). */
  weight: number;
  /** The occurrence's day, "YYYY-MM-DD" in the family's calendar. */
  day: string;
  task: { title: string; icon: string; category: TaskCategory };
}

/** A skill of the child, as list_skill_progress reads it. */
export interface SkillProgressEntry {
  skillId: string;
  /** The default skills' key (organization, school…); null for a skill the family created. */
  key: string | null;
  name: string;
  icon: string;
  level: SkillLevel;
  /** Days of the last 7 (today included) with a done footprint: the teen's weekly summary. */
  daysPracticed: number;
  /** The latest footprints, newest first (at most a dozen). */
  footprints: TrailFootprint[];
  /** The level's last move was down (B5-3): the map shows a light fog until it moves up again. */
  levelDropped: boolean;
}

export interface SkillProgressRepository {
  /** The child's active skills. not_found for a child the reader may not see. */
  listSkillProgress(childId: string): RepositoryResult<SkillProgressEntry[]>;
  /** A footprint or a level of the child changed: the screens read again (ADR-009). */
  subscribeToSkillProgress(
    childId: string,
    onChange: () => void,
    onStatus?: (status: ChildDayChannelStatus) => void,
  ): ChildDaySubscription;
}

/** Tolerance for sums of half footprints. */
const EPSILON = 1e-9;

const LEVEL_OF_MARK: Record<Mark, SkillLevel> = { helped: 'with_help', reminded: 'with_reminder', independent: 'independent' };

/** The footprints that count in the level now: the latest ones until their weight fills the window. */
export function windowOf<T extends { weight: number }>(footprints: readonly T[], config: RulesConfig = DEFAULT_RULES_CONFIG): T[] {
  const window: T[] = [];
  let total = 0;
  for (const footprint of footprints) {
    if (total >= config.skillWindowWeight - EPSILON) break;
    window.push(footprint);
    total += footprint.weight;
  }
  return window;
}

/** Whether a footprint is at the level above the current one or higher (it helps to move up). */
export function countsTowards(result: SkillResult, level: SkillLevel): boolean {
  return result !== 'not_done' && SKILL_LEVELS.indexOf(LEVEL_OF_MARK[result]) > SKILL_LEVELS.indexOf(level);
}

export type SkillProgressSummary =
  | {
      /** Already "independent": nothing above, keep practicing. */
      kind: 'top';
      level: SkillLevel;
      window: SkillHistoryEntry[];
    }
  | {
      kind: 'climbing';
      level: SkillLevel;
      /** The level the footprints are working towards. */
      next: SkillLevel;
      /** The footprints that count now (newest first). */
      window: SkillHistoryEntry[];
      /** Weight of the window at the next level or above: the "4" of "4 de 5 sozinho". */
      have: number;
      /** The window's weight: the "5". */
      of: number;
      /**
       * Whole footprints at the next level still needed to move up, each pushing the oldest out of
       * the window ("Faltam 2 pegadas sozinho para subir"). Always at least 1: the level moves when
       * a footprint is recorded.
       */
      missing: number;
    };

/**
 * Where a skill stands: at the top, or how much of the window is at the next level and how many
 * whole footprints there are still missing. Missing is worked out by adding footprints at the next
 * level, one by one, until nextSkillLevel moves up: half footprints and not done ones in the window
 * count exactly as they do in the level.
 */
export function skillProgress(
  level: SkillLevel,
  footprints: readonly { result: SkillResult; weight: number }[],
  config: RulesConfig = DEFAULT_RULES_CONFIG,
): SkillProgressSummary {
  const history: SkillHistoryEntry[] = footprints.map(({ result, weight }) => ({ result, weight }));
  const window = windowOf(history, config);
  const next = SKILL_LEVELS[SKILL_LEVELS.indexOf(level) + 1];
  if (!next) return { kind: 'top', level, window };

  const have = window.reduce((sum, entry) => (countsTowards(entry.result, level) ? sum + entry.weight : sum), 0);
  const step: SkillHistoryEntry = { result: next === 'with_reminder' ? 'reminded' : 'independent', weight: config.skillWeight.primary };
  let missing = 1;
  // A full window of footprints at the next level always moves up; the bound only guards the loop.
  const bound = Math.ceil(config.skillWindowWeight / config.skillWeight.primary) + 1;
  while (missing < bound && nextSkillLevel(level, [...Array<SkillHistoryEntry>(missing).fill(step), ...history], config) === level) {
    missing += 1;
  }
  return { kind: 'climbing', level, next, window, have, of: config.skillWindowWeight, missing };
}

export interface TrailCount {
  /** Footprints in the window (whole and half alike). */
  total: number;
  independent: number;
  reminded: number;
  helped: number;
  not_done: number;
}

/** How many footprints of each kind the window has: "Últimas 5: 3 sozinho, 1 com lembrete, 1 não feita". */
export function trailCount(window: readonly { result: SkillResult }[]): TrailCount {
  const count: TrailCount = { total: window.length, independent: 0, reminded: 0, helped: 0, not_done: 0 };
  for (const { result } of window) count[result] += 1;
  return count;
}
