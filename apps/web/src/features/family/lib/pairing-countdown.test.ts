import { describe, expect, it } from 'vitest';
import { countdownMilestone, formatCountdown, secondsLeft } from './pairing-countdown';

describe('pairing countdown', () => {
  it('counts whole seconds up to the deadline, rounding up, never below 0', () => {
    expect(secondsLeft(10_000, 0)).toBe(10);
    expect(secondsLeft(10_000, 300)).toBe(10);
    expect(secondsLeft(10_000, 1_000)).toBe(9);
    expect(secondsLeft(10_000, 10_000)).toBe(0);
    expect(secondsLeft(10_000, 99_000)).toBe(0);
  });

  it('formats as m:ss', () => {
    expect(formatCountdown(600)).toBe('10:00');
    expect(formatCountdown(582)).toBe('9:42');
    expect(formatCountdown(65)).toBe('1:05');
    expect(formatCountdown(5)).toBe('0:05');
    expect(formatCountdown(0)).toBe('0:00');
    expect(formatCountdown(-3)).toBe('0:00');
  });

  it('reaches a milestone only at 5 minutes, 1 minute and the end', () => {
    expect(countdownMilestone(600)).toBeNull();
    expect(countdownMilestone(301)).toBeNull();
    expect(countdownMilestone(300)).toBe('fiveMinutes');
    expect(countdownMilestone(61)).toBe('fiveMinutes');
    expect(countdownMilestone(60)).toBe('oneMinute');
    expect(countdownMilestone(1)).toBe('oneMinute');
    expect(countdownMilestone(0)).toBe('expired');
  });

  it('changes what is announced only 3 times in 10 minutes', () => {
    const spoken = new Set<string>();
    let last: string | null = null;
    for (let seconds = 600; seconds >= 0; seconds -= 1) {
      const milestone = countdownMilestone(seconds);
      if (milestone !== last && milestone) spoken.add(`${milestone}@${seconds}`);
      last = milestone;
    }
    expect([...spoken]).toEqual(['fiveMinutes@300', 'oneMinute@60', 'expired@0']);
  });
});
