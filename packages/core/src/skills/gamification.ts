// The gamification engine (B5-1), in three layers (decisoes-de-produto: Como o nível é medido,
// Conquistas, Confiança progressiva): the footprints an occurrence leaves, the badges and what the
// confidence does when a level changes. The database does the same in the transaction that closes
// the occurrence (record_footprints, recalculate_skill_levels, award_badge,
// apply_confirmation_automation); the integration tests check both give the same answers.
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';
import type { Mark } from '../tasks/mark';
import type { ConfirmationReleasedBy } from '../tasks/task-repository';
import { SKILL_LEVELS, type SkillLevel, type SkillResult } from './skill-level';

// Footprints ------------------------------------------------------------------------------------

export interface ClosedOccurrence {
  status: 'done' | 'not_done';
  /** The mark of a done occurrence. */
  mark: Mark | null;
  /** A choice of "Escolha 1 de 3" nobody made: it counts only in the primary skill. */
  missedChoice: boolean;
  skills: readonly { skillId: string; isPrimary: boolean }[];
}

export interface Footprint {
  skillId: string;
  /** The mark, or not_done (the database writes a null mark). */
  result: SkillResult;
  /** config.skillWeight.primary for the main skill, .secondary for the others. */
  weight: number;
}

/** What a closed occurrence leaves on each skill's trail (record_footprints). */
export function footprintsOf(occurrence: ClosedOccurrence, config: RulesConfig = DEFAULT_RULES_CONFIG): Footprint[] {
  const result: SkillResult = occurrence.status === 'done' && occurrence.mark ? occurrence.mark : 'not_done';
  return occurrence.skills
    .filter((skill) => occurrence.status === 'done' || !occurrence.missedChoice || skill.isPrimary)
    .map((skill) => ({
      skillId: skill.skillId,
      result,
      weight: skill.isPrimary ? config.skillWeight.primary : config.skillWeight.secondary,
    }));
}

// Levels ----------------------------------------------------------------------------------------

export type LevelChange = 'up' | 'down';

/** Up, down or null (the same level). */
export function levelChange(from: SkillLevel, to: SkillLevel): LevelChange | null {
  const difference = SKILL_LEVELS.indexOf(to) - SKILL_LEVELS.indexOf(from);
  if (difference === 0) return null;
  return difference > 0 ? 'up' : 'down';
}

// Badges ----------------------------------------------------------------------------------------

/** Every badge, in the database's order (badge_type). Each is earned once per child (and skill). */
export const BADGE_TYPES = [
  'first_task',
  'step_by_step',
  'focus',
  'path_opened',
  'on_my_own',
  'trust',
  'map_revealed',
  'did_not_give_up',
  'i_decide',
  'prepared',
  'family_moment',
  'my_proposal',
  'new_agreement',
  'my_week',
] as const;

export type BadgeType = (typeof BADGE_TYPES)[number];

/** One badge per skill of each of these types ("Por conta própria · Organização"). */
export const SKILL_BADGE_TYPES = ['path_opened', 'on_my_own'] as const satisfies readonly BadgeType[];

/** Badges of later blocks (the shop, the school calendar, the teen): the model is ready, nothing earns them yet. */
export const LATER_BADGE_TYPES = ['prepared', 'family_moment', 'my_proposal', 'new_agreement', 'my_week'] as const satisfies readonly BadgeType[];

/** The badge of moving up to a level: Caminho aberto at with_reminder, Por conta própria at independent. */
export function badgeOfLevelUp(from: SkillLevel, to: SkillLevel): 'path_opened' | 'on_my_own' | null {
  if (levelChange(from, to) !== 'up') return null;
  if (to === 'with_reminder') return 'path_opened';
  if (to === 'independent') return 'on_my_own';
  return null;
}

export interface DoneOccurrence {
  /** The task has steps, and every one of them was marked. */
  hasSteps: boolean;
  allStepsDone: boolean;
  /** The child asked for help during it. */
  askedForHelp: boolean;
}

/**
 * The badges a done occurrence earns (settle_occurrence): Começo da jornada, Passo a passo (a
 * guided task with every step) and Não desisti (asked for help and finished: it rewards finishing).
 */
export function badgesOfDone(occurrence: DoneOccurrence): BadgeType[] {
  const badges: BadgeType[] = ['first_task'];
  if (occurrence.hasSteps && occurrence.allStepsDone) badges.push('step_by_step');
  if (occurrence.askedForHelp) badges.push('did_not_give_up');
  return badges;
}

/** Mapa revelado: every active skill of the child at the top (and at least one). */
export function isMapRevealed(activeLevels: readonly SkillLevel[]): boolean {
  return activeLevels.length > 0 && activeLevels.every((level) => level === 'independent');
}

export interface EarnedBadge {
  type: BadgeType;
  skillId: string | null;
}

/** The badges not earned yet: a badge is earned once per child, type and skill, and never taken back. */
export function newBadges(earned: readonly EarnedBadge[], candidates: readonly EarnedBadge[]): EarnedBadge[] {
  const key = (badge: EarnedBadge) => `${badge.type}:${badge.skillId ?? ''}`;
  const seen = new Set(earned.map(key));
  return candidates.filter((badge) => {
    if (seen.has(key(badge))) return false;
    seen.add(key(badge));
    return true;
  });
}

// Confidence ------------------------------------------------------------------------------------

export type ConfidenceAction = 'release' | 'suggest_release' | 'restore' | 'suggest_restore';

export interface ConfidenceInput {
  from: SkillLevel;
  to: SkillLevel;
  /** The task whose primary skill moved. */
  task: { needsConfirmation: boolean; releasedBy: ConfirmationReleasedBy | null };
  /** The child's "Liberar a conferência automaticamente" (off by default). */
  autoRelease: boolean;
  /** The change came from a correction's recalculation: the confidence only gets suggestions. */
  afterCorrection?: boolean;
}

/**
 * What the confidence does when the primary skill of a task moves (apply_confirmation_automation).
 * Reaching "independent": the app releases the confirmation if the child's option is on, else it
 * suggests it. Leaving it: a release by the app or by an accepted suggestion comes back by itself;
 * the guardians' own release only becomes a suggestion. A correction never changes it by itself.
 */
export function confidenceAction(input: ConfidenceInput): ConfidenceAction | null {
  const reachedTop = input.to === 'independent' && input.from !== 'independent';
  const leftTop = input.from === 'independent' && input.to !== 'independent';
  const onlySuggest = input.afterCorrection ?? false;
  if (reachedTop && input.task.needsConfirmation) {
    return input.autoRelease && !onlySuggest ? 'release' : 'suggest_release';
  }
  if (leftTop && !input.task.needsConfirmation && input.task.releasedBy !== null) {
    const byTheApp = input.task.releasedBy === 'app' || input.task.releasedBy === 'suggestion';
    return byTheApp && !onlySuggest ? 'restore' : 'suggest_restore';
  }
  return null;
}
