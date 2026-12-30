import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES_CONFIG } from '../rules-config';
import type { SkillResult } from './skill-level';
import { countsTowards, skillProgress, trailCount, windowOf } from './skill-progress';

const full = (...results: SkillResult[]) => results.map((result) => ({ result, weight: 1 }));
const half = (...results: SkillResult[]) => results.map((result) => ({ result, weight: 0.5 }));

describe('windowOf', () => {
  it('the latest footprints until the weight of 5; half footprints take twice as many', () => {
    expect(windowOf(full('independent', 'reminded', 'helped', 'not_done', 'reminded', 'helped'))).toHaveLength(5);
    expect(windowOf(half(...Array<SkillResult>(12).fill('reminded')))).toHaveLength(10);
    expect(windowOf([...full('reminded', 'reminded'), ...half('helped', 'helped', 'helped', 'helped', 'helped', 'helped')])).toHaveLength(8);
    expect(windowOf(full('reminded'))).toHaveLength(1);
  });
});

describe('skillProgress', () => {
  it('4 of 5 at the next level already: the next footprint at that level moves up', () => {
    const progress = skillProgress('with_reminder', full('independent', 'independent', 'reminded', 'independent', 'independent'));
    expect(progress).toMatchObject({ kind: 'climbing', next: 'independent', have: 4, of: 5, missing: 1 });
  });

  it('3 of 5 with a reminded one at the end of the window: the next footprint pushes it out and moves up', () => {
    const progress = skillProgress('with_reminder', full('independent', 'reminded', 'independent', 'independent', 'reminded', 'reminded'));
    expect(progress).toMatchObject({ kind: 'climbing', have: 3, missing: 1 });
  });

  it('the window slides: when the oldest ones are at the level, they leave as the new ones come in', () => {
    // R, R, I, I, I: each new "sozinho" pushes an old "sozinho" out until the reminded ones leave.
    const progress = skillProgress('with_reminder', full('reminded', 'reminded', 'independent', 'independent', 'independent'));
    expect(progress).toMatchObject({ kind: 'climbing', have: 3, missing: 4 });
  });

  it('counts only what is above the current level: a reminded footprint helps with_help, not with_reminder', () => {
    expect(countsTowards('reminded', 'with_help')).toBe(true);
    expect(countsTowards('reminded', 'with_reminder')).toBe(false);
    expect(countsTowards('not_done', 'with_help')).toBe(false);
    expect(skillProgress('with_help', full('reminded', 'helped', 'reminded'))).toMatchObject({ next: 'with_reminder', have: 2, missing: 2 });
  });

  it('half footprints: weight, not count', () => {
    // Ten halves, six reminded (3 of 5): two whole reminded footprints push four halves out, two of them reminded.
    const trail = half('reminded', 'reminded', 'helped', 'reminded', 'reminded', 'helped', 'reminded', 'helped', 'reminded', 'helped');
    const progress = skillProgress('with_help', trail);
    expect(progress).toMatchObject({ kind: 'climbing', have: 3, of: 5 });
    expect(progress.kind === 'climbing' && progress.missing).toBe(2);
    // With 3.5 of 5 in halves, one whole footprint is still not enough when it pushes a reminded half out.
    expect(skillProgress('with_help', half('reminded', 'reminded', 'reminded', 'reminded', 'reminded', 'reminded', 'reminded', 'helped', 'helped', 'helped'))).toMatchObject({
      have: 3.5,
      missing: 1,
    });
  });

  it('an empty trail: the window must fill first, five footprints', () => {
    expect(skillProgress('with_help', [])).toMatchObject({ kind: 'climbing', have: 0, missing: 5 });
  });

  it('not done footprints in the window still count against it: moving up takes more', () => {
    const progress = skillProgress('with_reminder', full('not_done', 'independent', 'not_done', 'independent', 'independent'));
    expect(progress).toMatchObject({ have: 3 });
    expect(progress.kind === 'climbing' && progress.missing).toBe(3);
  });

  it('"Você já faz sozinho": at the top there is nothing missing, only the window', () => {
    const progress = skillProgress('independent', full('independent', 'independent', 'reminded', 'not_done', 'independent', 'independent'));
    expect(progress).toEqual({ kind: 'top', level: 'independent', window: full('independent', 'independent', 'reminded', 'not_done', 'independent') });
  });

  it('follows the rules: a smaller window needs fewer', () => {
    const config = { ...DEFAULT_RULES_CONFIG, skillWindowWeight: 3, skillLevelUpShare: 2 / 3 };
    expect(skillProgress('with_help', [], config)).toMatchObject({ of: 3, missing: 3 });
    expect(skillProgress('with_help', full('reminded', 'reminded'), config)).toMatchObject({ have: 2, missing: 1 });
  });
});

describe('trailCount', () => {
  it('"Últimas 5: 3 sozinho, 1 com lembrete, 1 não feita"', () => {
    expect(trailCount(full('independent', 'independent', 'reminded', 'not_done', 'independent'))).toEqual({
      total: 5,
      independent: 3,
      reminded: 1,
      helped: 0,
      not_done: 1,
    });
  });
});
