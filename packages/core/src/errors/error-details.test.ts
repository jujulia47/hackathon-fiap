import { describe, expect, it } from 'vitest';
import { readAlreadyApprovedDetail, readTooManyAttemptsDetail, readVersionConflictDetail } from './error-details';

const AT = '2026-12-21T18:30:00.000Z';

describe('readAlreadyApprovedDetail', () => {
  it('reads the right shape, with or without the approver (automatic approval)', () => {
    expect(readAlreadyApprovedDetail({ approvedBy: 'p1', approvedByName: 'Ana', approvedAt: AT })).toEqual({
      approvedBy: 'p1',
      approvedByName: 'Ana',
      approvedAt: AT,
    });
    expect(readAlreadyApprovedDetail({ approvedBy: null, approvedByName: null, approvedAt: AT })).toEqual({
      approvedBy: null,
      approvedByName: null,
      approvedAt: AT,
    });
  });

  it.each([
    ['missing', undefined],
    ['null', null],
    ['a string', 'Ana'],
    ['an array', [AT]],
    ['without approvedAt', { approvedByName: 'Ana' }],
    ['with an invalid date', { approvedByName: 'Ana', approvedAt: 'ontem' }],
    ['with a number as name', { approvedByName: 3, approvedAt: AT }],
  ])('returns undefined when the detail is %s', (_case, detail) => {
    expect(readAlreadyApprovedDetail(detail)).toBeUndefined();
  });
});

describe('readVersionConflictDetail', () => {
  it('reads the right shape and drops the extra fields', () => {
    expect(
      readVersionConflictDetail({
        currentVersion: 4,
        updatedBy: 'p2',
        updatedByName: 'Bruno',
        updatedAt: AT,
        task: { id: 't1' },
      }),
    ).toEqual({ currentVersion: 4, updatedBy: 'p2', updatedByName: 'Bruno', updatedAt: AT });
  });

  it.each([
    ['missing', undefined],
    ['without currentVersion', { updatedAt: AT }],
    ['with a fractional version', { currentVersion: 1.5, updatedAt: AT }],
    ['with the version as text', { currentVersion: '4', updatedAt: AT }],
    ['without updatedAt', { currentVersion: 4 }],
  ])('returns undefined when the detail is %s', (_case, detail) => {
    expect(readVersionConflictDetail(detail)).toBeUndefined();
  });
});

describe('readTooManyAttemptsDetail', () => {
  it('reads retryAfter', () => {
    expect(readTooManyAttemptsDetail({ retryAfter: AT })).toEqual({ retryAfter: AT });
  });

  it.each([
    ['missing', undefined],
    ['empty', {}],
    ['with an invalid date', { retryAfter: 'logo' }],
    ['in snake_case (not translated)', { retry_after: AT }],
  ])('returns undefined when the detail is %s', (_case, detail) => {
    expect(readTooManyAttemptsDetail(detail)).toBeUndefined();
  });
});
