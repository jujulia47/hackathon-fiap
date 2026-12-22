import { describe, expect, it } from 'vitest';
import { familyWeek } from './family-week';

describe('familyWeek', () => {
  it('is the week of today in the family timezone, not in UTC', () => {
    // Monday 28/12, 01:30 in UTC is still Sunday 27/12, 22:30 in São Paulo.
    expect(familyWeek('America/Sao_Paulo', new Date('2026-12-28T01:30:00Z'))).toEqual({
      today: '2026-12-27',
      start: '2026-12-21',
      end: '2026-12-27',
    });
    // The same instant in Lisbon is already Monday: the next week.
    expect(familyWeek('Europe/Lisbon', new Date('2026-12-28T01:30:00Z')).start).toBe('2026-12-28');
  });

  it('turns at midnight of the family, to the minute', () => {
    expect(familyWeek('America/Sao_Paulo', new Date('2026-12-28T02:59:00Z')).today).toBe('2026-12-27');
    expect(familyWeek('America/Sao_Paulo', new Date('2026-12-28T03:00:00Z'))).toMatchObject({ today: '2026-12-28', start: '2026-12-28' });
  });

  it('crosses the turn of the year', () => {
    expect(familyWeek('America/Sao_Paulo', new Date('2027-01-01T12:00:00Z'))).toEqual({
      today: '2027-01-01',
      start: '2026-12-28',
      end: '2027-01-03',
    });
    // New Year's Eve, 23:30 in São Paulo: still 2026, in the same week.
    expect(familyWeek('America/Sao_Paulo', new Date('2027-01-01T02:30:00Z')).today).toBe('2026-12-31');
  });

  it('a timezone ahead of UTC already lives the next day', () => {
    // Sunday 27/12, 13:00 in UTC is Monday 28/12, 02:00 in Auckland.
    expect(familyWeek('Pacific/Auckland', new Date('2026-12-27T13:00:00Z')).start).toBe('2026-12-28');
  });
});
