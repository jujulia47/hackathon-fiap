import { describe, expect, it } from 'vitest';
import {
  completionMessage,
  nextStepIndex,
  pendingStepCount,
  remainingMinutesToAnnounce,
  remainingSeconds,
} from './guided-task';

const STEPS = [{ position: 0 }, { position: 1 }, { position: 2 }];

describe('nextStepIndex', () => {
  it('is the first step when none is done', () => {
    expect(nextStepIndex(STEPS, [])).toBe(0);
  });

  it('is the first step not done, in order, even after one marked out of order', () => {
    expect(nextStepIndex(STEPS, [0])).toBe(1);
    expect(nextStepIndex(STEPS, [1])).toBe(0);
    expect(nextStepIndex(STEPS, [0, 2])).toBe(1);
  });

  it('is null when every step is done, or the task has none', () => {
    expect(nextStepIndex(STEPS, [2, 0, 1])).toBeNull();
    expect(nextStepIndex([], [])).toBeNull();
  });

  it('ignores positions that are not steps of the task', () => {
    expect(nextStepIndex(STEPS, [7])).toBe(0);
  });
});

describe('pendingStepCount', () => {
  it('counts the steps not marked', () => {
    expect(pendingStepCount(STEPS, [])).toBe(3);
    expect(pendingStepCount(STEPS, [1])).toBe(2);
    expect(pendingStepCount(STEPS, [0, 1, 2])).toBe(0);
  });
});

describe('remainingSeconds', () => {
  it('is the whole time before starting', () => {
    expect(remainingSeconds(2, 0)).toBe(120);
  });

  it('counts down with the time spent', () => {
    expect(remainingSeconds(2, 45)).toBe(75);
    expect(remainingSeconds(2, 44.2)).toBe(76);
  });

  it('stops at zero, never negative', () => {
    expect(remainingSeconds(2, 120)).toBe(0);
    expect(remainingSeconds(2, 500)).toBe(0);
  });

  it('a negative elapsed time counts as none', () => {
    expect(remainingSeconds(1, -5)).toBe(60);
  });
});

describe('remainingMinutesToAnnounce', () => {
  it('rounds up to whole minutes, so it changes once a minute', () => {
    expect(remainingMinutesToAnnounce(300)).toBe(5);
    expect(remainingMinutesToAnnounce(299)).toBe(5);
    expect(remainingMinutesToAnnounce(241)).toBe(5);
    expect(remainingMinutesToAnnounce(240)).toBe(4);
    expect(remainingMinutesToAnnounce(1)).toBe(1);
    expect(remainingMinutesToAnnounce(0)).toBe(0);
  });
});

describe('completionMessage', () => {
  it('without confirmation: the crystals are earned', () => {
    expect(completionMessage({ needsConfirmation: false, crystals: 15 })).toEqual({ key: 'crystals_earned', crystals: 15 });
  });

  it('with confirmation: the crystals are on the way', () => {
    expect(completionMessage({ needsConfirmation: true, crystals: 15 })).toEqual({ key: 'crystals_on_the_way', crystals: 15 });
  });
});
