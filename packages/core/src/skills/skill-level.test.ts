import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES_CONFIG } from '../rules-config';
import { INITIAL_SKILL_LEVEL, nextSkillLevel, type SkillHistoryEntry, type SkillResult } from './skill-level';

const { primary, secondary } = DEFAULT_RULES_CONFIG.skillWeight;

const full = (...results: SkillResult[]): SkillHistoryEntry[] =>
  results.map((result) => ({ result, weight: primary }));
const half = (...results: SkillResult[]): SkillHistoryEntry[] =>
  results.map((result) => ({ result, weight: secondary }));

describe('nextSkillLevel', () => {
  it('starts at with_help', () => {
    expect(INITIAL_SKILL_LEVEL).toBe('with_help');
  });

  it('backpack example: 4 of 5 reminded moves from with_help to with_reminder', () => {
    const history = full('reminded', 'reminded', 'helped', 'reminded', 'reminded');
    expect(nextSkillLevel('with_help', history)).toBe('with_reminder');
  });

  it('backpack example: 3 not_done in 5 moves down one level', () => {
    const history = full('not_done', 'independent', 'not_done', 'reminded', 'not_done');
    expect(nextSkillLevel('with_reminder', history)).toBe('with_help');
  });

  it('does not change with an incomplete window', () => {
    expect(nextSkillLevel('with_help', full('reminded', 'reminded', 'reminded', 'reminded'))).toBe('with_help');
    expect(nextSkillLevel('independent', [...full('not_done', 'not_done', 'not_done', 'not_done'), ...half('not_done')])).toBe(
      'independent',
    );
    expect(nextSkillLevel('with_reminder', [])).toBe('with_reminder');
  });

  it('half weights: 3 full + 4 half add up to the window of 5', () => {
    // Up weight: 3 full independent + 2 half independent = 4 of 5 (80%).
    const history = [
      ...full('independent', 'independent', 'independent'),
      ...half('independent', 'independent', 'reminded', 'reminded'),
    ];
    expect(nextSkillLevel('with_reminder', history)).toBe('independent');
  });

  it('half weights: the window stops at weight 5 and ignores older entries', () => {
    const window = [...half('reminded', 'reminded', 'reminded', 'reminded'), ...full('reminded', 'reminded', 'reminded')];
    const older = full('not_done', 'not_done', 'not_done', 'not_done', 'not_done');
    expect(nextSkillLevel('with_help', [...window, ...older])).toBe('with_reminder');
  });

  it('half weights: 3.5 of 5 up is not enough', () => {
    const history = [...full('reminded', 'reminded', 'reminded', 'helped'), ...half('reminded', 'helped')];
    expect(nextSkillLevel('with_help', history)).toBe('with_help');
  });

  it('counts levels above the next one toward moving up', () => {
    const history = full('independent', 'reminded', 'independent', 'reminded', 'helped');
    expect(nextSkillLevel('with_help', history)).toBe('with_reminder');
  });

  it('moves only one level at a time', () => {
    const history = full('independent', 'independent', 'independent', 'independent', 'independent');
    expect(nextSkillLevel('with_help', history)).toBe('with_reminder');
  });

  it('marks at the current level do not count toward moving up', () => {
    const history = full('reminded', 'reminded', 'reminded', 'reminded', 'independent');
    expect(nextSkillLevel('with_reminder', history)).toBe('with_reminder');
  });

  it('stays at the top and at the bottom', () => {
    expect(nextSkillLevel('independent', full('independent', 'independent', 'independent', 'independent', 'independent'))).toBe(
      'independent',
    );
    expect(nextSkillLevel('with_help', full('not_done', 'not_done', 'not_done', 'not_done', 'not_done'))).toBe('with_help');
  });

  it('2 not_done in 5 (40%) does not move down', () => {
    const history = full('not_done', 'independent', 'not_done', 'reminded', 'reminded');
    expect(nextSkillLevel('with_reminder', history)).toBe('with_reminder');
  });

  it('moving down wins when both rules hold', () => {
    // With the defaults (80% up, 60% down) both can never hold, so the test lowers the shares.
    const config = { ...DEFAULT_RULES_CONFIG, skillLevelUpShare: 0.4, skillLevelDownShare: 0.4 };
    const history = full('not_done', 'independent', 'not_done', 'independent', 'reminded');
    expect(nextSkillLevel('with_reminder', history, config)).toBe('with_help');
  });
});
