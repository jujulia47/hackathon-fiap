import { describe, expect, it } from 'vitest';
import { dayProgress, greetingFor, groupByPeriod, isPastTime, pickNowOccurrence, type DayOccurrence } from './my-day';
import type { OccurrenceStatus } from './occurrence-status';

const SAO_PAULO = 'America/Sao_Paulo';

type Item = DayOccurrence & { id: string };

/** An occurrence on 2026-12-23 at hh:mm in São Paulo (UTC-3). */
const at = (id: string, hhmm: string, status: OccurrenceStatus = 'todo'): Item => ({
  id,
  status,
  scheduledAt: `2026-12-23T${hhmm}:00-03:00`,
});
const now = (hhmm: string) => new Date(`2026-12-23T${hhmm}:00-03:00`);
const pick = (items: Item[], hhmm: string) => pickNowOccurrence(items, now(hhmm))?.id ?? null;

describe('pickNowOccurrence', () => {
  it('first the one already started: in progress before paused, whatever the time', () => {
    const day = [at('todo', '07:00'), at('paused', '06:00', 'paused'), at('going', '20:00', 'in_progress')];
    expect(pick(day, '07:30')).toBe('going');
    expect(pick([at('todo', '07:00'), at('paused', '09:00', 'paused')], '07:30')).toBe('paused');
  });

  it('then the one in review, before any todo', () => {
    expect(pick([at('late', '07:00'), at('review', '06:00', 'in_review'), at('next', '08:00')], '07:30')).toBe('review');
  });

  it('then the most recent todo whose time has come', () => {
    const day = [at('early', '06:30'), at('recent', '07:15'), at('next', '08:00')];
    expect(pick(day, '07:30')).toBe('recent');
    // Exactly at its time, it is already due.
    expect(pick(day, '07:15')).toBe('recent');
  });

  it('then the next todo of the day', () => {
    expect(pick([at('later', '18:00'), at('next', '13:00')], '07:30')).toBe('next');
  });

  it('leaves out canceled, done, not done and awaiting confirmation; null with nothing left', () => {
    const finished = [
      at('canceled', '07:00', 'canceled'),
      at('done', '07:10', 'done'),
      at('not-done', '07:20', 'not_done'),
      at('waiting', '07:25', 'awaiting_confirmation'),
    ];
    expect(pick(finished, '07:30')).toBeNull();
    expect(pick([...finished, at('next', '20:00')], '07:30')).toBe('next');
    expect(pick([], '07:30')).toBeNull();
  });

  it('at the turn of a period, a morning task that passed stays "Agora" until the afternoon one is due', () => {
    const day = [at('morning', '11:30'), at('afternoon', '12:30')];
    expect(pick(day, '11:59')).toBe('morning');
    expect(pick(day, '12:00')).toBe('morning');
    expect(pick(day, '12:30')).toBe('afternoon');
  });

  it('a postponed todo counts at its new time', () => {
    // Postponing moves scheduledAt: at 18:00 the 19:00 one is the next, not a late one.
    expect(pick([at('postponed', '19:00'), at('late', '17:00', 'done')], '18:00')).toBe('postponed');
  });
});

describe('isPastTime', () => {
  it('only a todo whose time has come', () => {
    expect(isPastTime(at('a', '07:00'), now('07:30'))).toBe(true);
    expect(isPastTime(at('a', '08:00'), now('07:30'))).toBe(false);
    expect(isPastTime(at('a', '07:00', 'in_progress'), now('07:30'))).toBe(false);
  });
});

describe('groupByPeriod', () => {
  it('splits by the hours of dayPeriod in the family time zone, in the order of the day', () => {
    const groups = groupByPeriod(
      [at('dinner', '19:00'), at('lunch', '12:00'), at('school', '07:00'), at('bath', '17:00'), at('read', '11:59'), at('snack', '16:59')],
      SAO_PAULO,
    );
    expect(groups.map((group) => [group.period, group.occurrences.map((item) => item.id)])).toEqual([
      ['morning', ['school', 'read']],
      ['afternoon', ['lunch', 'snack']],
      ['evening', ['bath']],
      ['night', ['dinner']],
    ]);
  });

  it('uses the family time zone, not UTC: 7h in São Paulo is 10h UTC and still morning', () => {
    const [morning] = groupByPeriod([{ id: 'a', status: 'todo', scheduledAt: '2026-12-23T10:00:00Z' }], SAO_PAULO);
    expect(morning!.occurrences).toHaveLength(1);
    const tokyo = groupByPeriod([{ id: 'a', status: 'todo', scheduledAt: '2026-12-23T10:00:00Z' }], 'Asia/Tokyo');
    expect(tokyo.find((group) => group.period === 'night')!.occurrences).toHaveLength(1);
  });

  it('keeps the four periods even when empty; before 5h is night', () => {
    const groups = groupByPeriod([at('early', '04:30')], SAO_PAULO);
    expect(groups.map((group) => group.period)).toEqual(['morning', 'afternoon', 'evening', 'night']);
    expect(groups[3]!.occurrences.map((item) => item.id)).toEqual(['early']);
  });
});

describe('greetingFor', () => {
  it('good morning, good afternoon (also in the evening) and good night', () => {
    expect(greetingFor('morning')).toBe('good_morning');
    expect(greetingFor('afternoon')).toBe('good_afternoon');
    expect(greetingFor('evening')).toBe('good_afternoon');
    expect(greetingFor('night')).toBe('good_night');
  });
});

describe('dayProgress', () => {
  it('counts done and awaiting confirmation as done, out of everything but canceled', () => {
    const day = [
      at('a', '07:00', 'done'),
      at('b', '08:00', 'awaiting_confirmation'),
      at('c', '09:00', 'todo'),
      at('d', '10:00', 'in_progress'),
      at('e', '11:00', 'not_done'),
      at('f', '12:00', 'in_review'),
      at('g', '13:00', 'canceled'),
      at('h', '14:00', 'paused'),
    ];
    expect(dayProgress(day)).toEqual({ done: 2, total: 7 });
  });

  it('an empty day, or only canceled ones, is 0 of 0', () => {
    expect(dayProgress([])).toEqual({ done: 0, total: 0 });
    expect(dayProgress([at('x', '07:00', 'canceled')])).toEqual({ done: 0, total: 0 });
  });

  it('everything done is total of total', () => {
    expect(dayProgress([at('a', '07:00', 'done'), at('b', '19:00', 'awaiting_confirmation')])).toEqual({ done: 2, total: 2 });
  });
});
