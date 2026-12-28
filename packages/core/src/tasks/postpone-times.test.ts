import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES_CONFIG } from '../rules-config';
import {
  checkPostponeTime,
  childPostponeState,
  customPostponeBounds,
  instantAt,
  localDateTimeIn,
  postponeSuggestions,
} from './postpone-times';

const SP = 'America/Sao_Paulo'; // UTC-3, no daylight saving time
/** 22/12/2026 at hh:mm in São Paulo. */
const at = (hour: number, minute = 0) => instantAt('2026-12-22', { hour, minute }, SP);
const labels = (now: Date) =>
  postponeSuggestions(now, SP).map(({ kind, local }) => `${kind} ${local.hour}:${String(local.minute).padStart(2, '0')}`);

describe('instantAt and localDateTimeIn', () => {
  it('turn a local time of the family into the instant and back', () => {
    expect(at(16, 30).toISOString()).toBe('2026-12-22T19:30:00.000Z');
    expect(localDateTimeIn(new Date('2026-12-23T02:59:00Z'), SP)).toEqual({ date: '2026-12-22', time: { hour: 23, minute: 59 } });
  });

  it('follow a change of offset (New York, daylight saving time on 8/3/2026)', () => {
    expect(instantAt('2026-03-07', { hour: 9, minute: 0 }, 'America/New_York').toISOString()).toBe('2026-03-07T14:00:00.000Z');
    expect(instantAt('2026-03-09', { hour: 9, minute: 0 }, 'America/New_York').toISOString()).toBe('2026-03-09T13:00:00.000Z');
  });
});

describe('postponeSuggestions', () => {
  it('in the morning: 15 min, 30 min, 1 h (rounded up to 5 minutes) and after lunch', () => {
    expect(labels(at(9, 2))).toEqual(['in_15 9:20', 'in_30 9:35', 'in_60 10:05', 'after_lunch 13:30']);
  });

  it('in the afternoon and the end of the day: after dinner', () => {
    expect(labels(at(15, 0))).toEqual(['in_15 15:15', 'in_30 15:30', 'in_60 16:00', 'after_dinner 20:30']);
    expect(labels(at(18, 40))).toEqual(['in_15 18:55', 'in_30 19:10', 'in_60 19:40', 'after_dinner 20:30']);
  });

  it('at night: no meal, only what is still today', () => {
    expect(labels(at(20, 0))).toEqual(['in_15 20:15', 'in_30 20:30', 'in_60 21:00']);
    expect(labels(at(23, 10))).toEqual(['in_15 23:25', 'in_30 23:40']);
  });

  it('near the end of the day: never after 23h55, never tomorrow', () => {
    expect(labels(at(23, 30))).toEqual(['in_15 23:45']);
    expect(labels(at(23, 50))).toEqual([]);
  });

  it('a meal just ahead is left out when it is not later than 1 hour from now', () => {
    expect(labels(at(11, 50))).toEqual(['in_15 12:05', 'in_30 12:20', 'in_60 12:50', 'after_lunch 13:30']);
    expect(labels(at(19, 45))).toEqual(['in_15 20:00', 'in_30 20:15', 'in_60 20:45']);
  });

  it('each suggestion is an instant of today, after now', () => {
    const now = at(10, 7);
    for (const suggestion of postponeSuggestions(now, SP)) {
      expect(checkPostponeTime(new Date(suggestion.at), now, SP)).toBeNull();
    }
  });
});

describe('checkPostponeTime', () => {
  it('today after now is fine; now or before is past; tomorrow is another day', () => {
    const now = at(10, 0);
    expect(checkPostponeTime(at(10, 5), now, SP)).toBeNull();
    expect(checkPostponeTime(at(10, 0), now, SP)).toBe('past');
    expect(checkPostponeTime(at(9, 0), now, SP)).toBe('past');
    expect(checkPostponeTime(instantAt('2026-12-23', { hour: 0, minute: 5 }, SP), now, SP)).toBe('other_day');
  });
});

describe('customPostponeBounds', () => {
  it('from the next step of 5 minutes to 23h55; null with no time left', () => {
    expect(customPostponeBounds(at(10, 0), SP)).toEqual({ earliest: { hour: 10, minute: 5 }, latest: { hour: 23, minute: 55 } });
    expect(customPostponeBounds(at(10, 3), SP)?.earliest).toEqual({ hour: 10, minute: 5 });
    expect(customPostponeBounds(at(23, 55), SP)).toBeNull();
  });
});

describe('childPostponeState', () => {
  it('child: one a day; teen: two; paused postpones too', () => {
    expect(childPostponeState({ status: 'todo', childPostponeCount: 0 }, 'child')).toEqual({ kind: 'available', left: 1 });
    expect(childPostponeState({ status: 'todo', childPostponeCount: 1 }, 'child')).toEqual({ kind: 'limit_reached' });
    expect(childPostponeState({ status: 'paused', childPostponeCount: 1 }, 'teen')).toEqual({ kind: 'available', left: 1 });
    expect(childPostponeState({ status: 'todo', childPostponeCount: 2 }, 'teen')).toEqual({ kind: 'limit_reached' });
  });

  it('started, done or in review: nothing to offer', () => {
    for (const status of ['in_progress', 'in_review', 'done', 'awaiting_confirmation', 'not_done', 'canceled'] as const) {
      expect(childPostponeState({ status, childPostponeCount: 0 }, 'child')).toEqual({ kind: 'not_postponable' });
    }
  });

  it('follows the rules config', () => {
    const config = { ...DEFAULT_RULES_CONFIG, postponeLimitPerDay: { child: 2, teen: 3 } };
    expect(childPostponeState({ status: 'todo', childPostponeCount: 1 }, 'child', config)).toEqual({ kind: 'available', left: 1 });
  });
});
