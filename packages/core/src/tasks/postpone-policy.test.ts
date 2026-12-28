import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES_CONFIG } from '../rules-config';
import { checkPostpone, countsTowardPostponeLimit, postponeLimitPerDay } from './postpone-policy';
import type { Actor } from './occurrence-status';

const child: Actor = { kind: 'child', mode: 'child' };
const teen: Actor = { kind: 'child', mode: 'teen' };
const guardian: Actor = { kind: 'guardian' };

describe('postponeLimitPerDay', () => {
  it('is 1 in child mode and 2 in teen mode', () => {
    expect(postponeLimitPerDay('child')).toBe(1);
    expect(postponeLimitPerDay('teen')).toBe(2);
  });
});

describe('checkPostpone', () => {
  it('child mode: allows the first postpone of the day and blocks the second', () => {
    expect(checkPostpone({ actor: child, childPostponesToday: 0 })).toEqual({
      allowed: true,
      countsTowardLimit: true,
    });
    expect(checkPostpone({ actor: child, childPostponesToday: 1 })).toEqual({
      allowed: false,
      reason: 'postpone_limit_reached',
    });
  });

  it('teen mode: allows two postpones a day and blocks the third', () => {
    expect(checkPostpone({ actor: teen, childPostponesToday: 1 }).allowed).toBe(true);
    expect(checkPostpone({ actor: teen, childPostponesToday: 2 })).toEqual({
      allowed: false,
      reason: 'postpone_limit_reached',
    });
  });

  it('guardian: always allowed and never counted', () => {
    expect(checkPostpone({ actor: guardian, childPostponesToday: 10 })).toEqual({
      allowed: true,
      countsTowardLimit: false,
    });
    expect(countsTowardPostponeLimit(guardian)).toBe(false);
    expect(countsTowardPostponeLimit(child)).toBe(true);
  });

  it('system: not allowed', () => {
    expect(checkPostpone({ actor: { kind: 'system' }, childPostponesToday: 0 })).toEqual({
      allowed: false,
      reason: 'not_allowed_for_actor',
    });
  });

  it('one-off task: the same limit as a recurring one (B4-7), there is no due date in the decision', () => {
    expect(checkPostpone({ actor: child, childPostponesToday: 1 })).toEqual({ allowed: false, reason: 'postpone_limit_reached' });
    expect(checkPostpone({ actor: teen, childPostponesToday: 1 }).allowed).toBe(true);
  });

  it('uses the limits from the config', () => {
    const config = { ...DEFAULT_RULES_CONFIG, postponeLimitPerDay: { child: 3, teen: 4 } };
    expect(checkPostpone({ actor: child, childPostponesToday: 2 }, config).allowed).toBe(true);
  });
});
