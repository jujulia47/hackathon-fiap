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

  it('one-off task: no daily limit before the due date', () => {
    const input = { actor: child, childPostponesToday: 7, today: '2026-12-18', dueDate: '2026-12-20' };
    expect(checkPostpone(input).allowed).toBe(true);
  });

  it('one-off task: the daily limit applies on the due date', () => {
    const onDueDate = { actor: child, today: '2026-12-20', dueDate: '2026-12-20' };
    expect(checkPostpone({ ...onDueDate, childPostponesToday: 0 }).allowed).toBe(true);
    expect(checkPostpone({ ...onDueDate, childPostponesToday: 1 }).allowed).toBe(false);
  });

  it('one-off task: no postpone after the due date', () => {
    const input = { actor: teen, childPostponesToday: 0, today: '2026-12-21', dueDate: '2026-12-20' };
    expect(checkPostpone(input)).toEqual({ allowed: false, reason: 'postpone_limit_reached' });
  });

  it('uses the limits from the config', () => {
    const config = { ...DEFAULT_RULES_CONFIG, postponeLimitPerDay: { child: 3, teen: 4 } };
    expect(checkPostpone({ actor: child, childPostponesToday: 2 }, config).allowed).toBe(true);
  });
});
