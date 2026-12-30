import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES_CONFIG } from '../rules-config';
import {
  BADGE_TYPES,
  LATER_BADGE_TYPES,
  badgeOfLevelUp,
  badgesOfDone,
  confidenceAction,
  footprintsOf,
  isMapRevealed,
  levelChange,
  newBadges,
  type ConfidenceInput,
} from './gamification';
import { nextSkillLevel, type SkillHistoryEntry } from './skill-level';

const SKILLS = [
  { skillId: 'organization', isPrimary: true },
  { skillId: 'school', isPrimary: false },
];

describe('footprintsOf', () => {
  it('a done occurrence: its mark on every skill, 1 on the primary and 0.5 on a secondary', () => {
    expect(footprintsOf({ status: 'done', mark: 'reminded', missedChoice: false, skills: SKILLS })).toEqual([
      { skillId: 'organization', result: 'reminded', weight: 1 },
      { skillId: 'school', result: 'reminded', weight: 0.5 },
    ]);
  });

  it('a not_done one counts against every skill; a missed choice only against the primary', () => {
    expect(footprintsOf({ status: 'not_done', mark: null, missedChoice: false, skills: SKILLS }).map((f) => f.result)).toEqual([
      'not_done',
      'not_done',
    ]);
    expect(footprintsOf({ status: 'not_done', mark: null, missedChoice: true, skills: SKILLS })).toEqual([
      { skillId: 'organization', result: 'not_done', weight: 1 },
    ]);
  });

  it('the weights come from the rules', () => {
    const config = { ...DEFAULT_RULES_CONFIG, skillWeight: { primary: 2, secondary: 1 } };
    expect(footprintsOf({ status: 'done', mark: 'independent', missedChoice: false, skills: SKILLS }, config).map((f) => f.weight)).toEqual([2, 1]);
  });
});

describe('the level from the footprints', () => {
  const trail = (...entries: [SkillHistoryEntry['result'], number][]) => entries.map(([result, weight]) => ({ result, weight }));

  it('moves up with 4 of 5 at the next level or above', () => {
    expect(nextSkillLevel('with_help', trail(['reminded', 1], ['independent', 1], ['reminded', 1], ['helped', 1], ['reminded', 1]))).toBe('with_reminder');
    expect(nextSkillLevel('with_help', trail(['reminded', 1], ['helped', 1], ['reminded', 1], ['helped', 1], ['reminded', 1]))).toBe('with_help');
  });

  it('a secondary skill counts half: ten half footprints fill the window', () => {
    const halves = Array.from({ length: 10 }, (_, index) => ({ result: index < 8 ? 'reminded' : 'helped', weight: 0.5 }) as const);
    expect(nextSkillLevel('with_help', halves)).toBe('with_reminder');
    expect(nextSkillLevel('with_help', halves.slice(0, 9))).toBe('with_help');
  });

  it('moves down with 3 of 5 not_done, and down wins over up', () => {
    expect(nextSkillLevel('independent', trail(['not_done', 1], ['independent', 1], ['not_done', 1], ['independent', 1], ['not_done', 1]))).toBe(
      'with_reminder',
    );
    expect(nextSkillLevel('independent', trail(['not_done', 1], ['independent', 1], ['independent', 1], ['not_done', 1], ['independent', 1]))).toBe(
      'independent',
    );
  });

  it('a correction removes the footprint and recalculates from the rest: the level only moves if the rest says so', () => {
    const history = trail(['independent', 1], ['reminded', 1], ['reminded', 1], ['reminded', 1], ['reminded', 1], ['helped', 1]);
    expect(nextSkillLevel('with_help', history)).toBe('with_reminder');
    // The latest footprint is corrected away: the rest keeps the level reached.
    expect(nextSkillLevel('with_reminder', history.slice(1))).toBe('with_reminder');
  });

  it('levelChange says up, down or nothing', () => {
    expect(levelChange('with_help', 'with_reminder')).toBe('up');
    expect(levelChange('independent', 'with_reminder')).toBe('down');
    expect(levelChange('with_reminder', 'with_reminder')).toBeNull();
  });
});

describe('badges', () => {
  it('are the database\'s fourteen, and five wait for later blocks', () => {
    expect(BADGE_TYPES).toHaveLength(14);
    for (const later of LATER_BADGE_TYPES) expect(BADGE_TYPES).toContain(later);
  });

  it('Caminho aberto at with_reminder, Por conta própria at independent, nothing moving down', () => {
    expect(badgeOfLevelUp('with_help', 'with_reminder')).toBe('path_opened');
    expect(badgeOfLevelUp('with_reminder', 'independent')).toBe('on_my_own');
    expect(badgeOfLevelUp('independent', 'with_reminder')).toBeNull();
    expect(badgeOfLevelUp('with_reminder', 'with_reminder')).toBeNull();
  });

  it('a done occurrence: Começo da jornada always, Passo a passo with every step, Não desisti after help', () => {
    expect(badgesOfDone({ hasSteps: false, allStepsDone: false, askedForHelp: false })).toEqual(['first_task']);
    expect(badgesOfDone({ hasSteps: true, allStepsDone: false, askedForHelp: false })).toEqual(['first_task']);
    expect(badgesOfDone({ hasSteps: true, allStepsDone: true, askedForHelp: true })).toEqual(['first_task', 'step_by_step', 'did_not_give_up']);
  });

  it('Mapa revelado only with every active skill at the top', () => {
    expect(isMapRevealed(['independent', 'independent'])).toBe(true);
    expect(isMapRevealed(['independent', 'with_reminder'])).toBe(false);
    expect(isMapRevealed([])).toBe(false);
  });

  it('are earned once per type and skill, and never taken back', () => {
    const earned = [{ type: 'path_opened', skillId: 'organization' }] as const;
    expect(
      newBadges(earned, [
        { type: 'path_opened', skillId: 'organization' },
        { type: 'path_opened', skillId: 'school' },
        { type: 'first_task', skillId: null },
        { type: 'first_task', skillId: null },
      ]),
    ).toEqual([
      { type: 'path_opened', skillId: 'school' },
      { type: 'first_task', skillId: null },
    ]);
  });
});

describe('confidenceAction', () => {
  const asking = { needsConfirmation: true, releasedBy: null };
  const input = (overrides: Partial<ConfidenceInput>): ConfidenceInput => ({
    from: 'with_reminder',
    to: 'independent',
    task: asking,
    autoRelease: false,
    ...overrides,
  });

  it('reaching independent: a suggestion, or the release when the child\'s option is on', () => {
    expect(confidenceAction(input({}))).toBe('suggest_release');
    expect(confidenceAction(input({ autoRelease: true }))).toBe('release');
    // Already without confirmation: nothing to release.
    expect(confidenceAction(input({ task: { needsConfirmation: false, releasedBy: null } }))).toBeNull();
  });

  it('leaving independent: the app\'s release comes back by itself, the guardians\' becomes a suggestion', () => {
    const down = { from: 'independent', to: 'with_reminder' } as const;
    expect(confidenceAction(input({ ...down, task: { needsConfirmation: false, releasedBy: 'app' } }))).toBe('restore');
    expect(confidenceAction(input({ ...down, task: { needsConfirmation: false, releasedBy: 'suggestion' } }))).toBe('restore');
    expect(confidenceAction(input({ ...down, task: { needsConfirmation: false, releasedBy: 'guardians' } }))).toBe('suggest_restore');
    // Created without confirmation: never touched.
    expect(confidenceAction(input({ ...down, task: { needsConfirmation: false, releasedBy: null } }))).toBeNull();
  });

  it('a correction alone never changes it: only suggestions', () => {
    expect(confidenceAction(input({ autoRelease: true, afterCorrection: true }))).toBe('suggest_release');
    expect(
      confidenceAction(input({ from: 'independent', to: 'with_reminder', task: { needsConfirmation: false, releasedBy: 'app' }, afterCorrection: true })),
    ).toBe('suggest_restore');
  });

  it('a move that neither reaches nor leaves the top does nothing', () => {
    expect(confidenceAction(input({ from: 'with_help', to: 'with_reminder', autoRelease: true }))).toBeNull();
  });
});
