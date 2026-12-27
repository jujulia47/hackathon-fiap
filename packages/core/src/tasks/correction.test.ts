import { describe, expect, it, vi } from 'vitest';
import { infrastructureError, ruleError } from '../errors/repository-errors';
import { fail, ok } from '../errors/result';
import { DEFAULT_RULES_CONFIG } from '../rules-config';
import {
  correctApproval,
  correctionMinutesLeft,
  correctionSplit,
  correctionWindowEndsAt,
  type CorrectionRepository,
} from './correction';
import type { Occurrence } from './occurrence-repository';

const occurrence = { id: 'o1', status: 'in_review' } as Occurrence;

describe('correctionSplit', () => {
  it.each([
    [10, 30, { reversed: 10, fromBalance: 10, absorbed: 0 }],
    [10, 4, { reversed: 10, fromBalance: 4, absorbed: 6 }],
    [10, 0, { reversed: 10, fromBalance: 0, absorbed: 10 }],
    [0, 12, { reversed: 0, fromBalance: 0, absorbed: 0 }],
    [10, -3, { reversed: 10, fromBalance: 0, absorbed: 10 }],
  ])('credit %i, balance %i', (credit, balance, split) => {
    expect(correctionSplit(credit, balance)).toEqual(split);
  });
});

describe('the correction window', () => {
  const approved = { status: 'done' as const, approvedAt: '2026-12-26T12:00:00Z', doneAt: '2026-12-26T11:00:00Z' };

  it('counts from the approval, or from the completion without confirmation', () => {
    expect(correctionWindowEndsAt(approved)?.toISOString()).toBe('2026-12-27T12:00:00.000Z');
    expect(correctionWindowEndsAt({ ...approved, approvedAt: null })?.toISOString()).toBe('2026-12-27T11:00:00.000Z');
  });

  it('only a done occurrence has one', () => {
    expect(correctionWindowEndsAt({ ...approved, status: 'in_review' })).toBeNull();
    expect(correctionWindowEndsAt({ status: 'done', approvedAt: null, doneAt: null })).toBeNull();
  });

  it('minutes left, at least 1 while open; null when closed', () => {
    expect(correctionMinutesLeft(approved, new Date('2026-12-26T12:00:00Z'))).toBe(24 * 60);
    expect(correctionMinutesLeft(approved, new Date('2026-12-27T11:59:30Z'))).toBe(1);
    expect(correctionMinutesLeft(approved, new Date('2026-12-27T12:00:00Z'))).toBeNull();
    expect(correctionMinutesLeft(approved, new Date('2026-12-26T14:00:00Z'), { ...DEFAULT_RULES_CONFIG, correctionWindowHours: 1 })).toBeNull();
  });
});

describe('correctApproval', () => {
  it('sends the trimmed note and says what left the balance and what the family absorbed', async () => {
    const correctOccurrence = vi.fn<CorrectionRepository['correctOccurrence']>(async () => ok({ occurrence, reversed: 10, absorbed: 6 }));
    expect(await correctApproval({ correctOccurrence }, { occurrenceId: 'o1', note: '  Faltou o caderno. ' })).toEqual(
      ok({ kind: 'corrected', occurrence, reversed: 10, absorbed: 6, fromBalance: 4 }),
    );
    expect(correctOccurrence).toHaveBeenCalledWith({ occurrenceId: 'o1', note: 'Faltou o caderno.' });
  });

  it.each([
    ['empty', '  '],
    ['too long', 'a'.repeat(DEFAULT_RULES_CONFIG.revisionNoteMaxLength + 1)],
  ])('a note %s is invalid_input without calling', async (_case, note) => {
    const correctOccurrence = vi.fn<CorrectionRepository['correctOccurrence']>();
    expect(await correctApproval({ correctOccurrence }, { occurrenceId: 'o1', note })).toEqual(fail(ruleError('invalid_input')));
    expect(correctOccurrence).not.toHaveBeenCalled();
  });

  it('already_corrected is an outcome with who, when and the note', async () => {
    const detail = { correctedBy: 'p2', correctedByName: 'Bruno', correctedAt: '2026-12-26T22:02:00Z', note: 'Falta' };
    const correctOccurrence = vi.fn<CorrectionRepository['correctOccurrence']>(async () => fail(ruleError('already_corrected', detail)));
    expect(await correctApproval({ correctOccurrence }, { occurrenceId: 'o1', note: 'x' })).toEqual(ok({ kind: 'already_corrected', detail }));
  });

  it('the window closed, or the network, is an error', async () => {
    const closed = vi.fn<CorrectionRepository['correctOccurrence']>(async () => fail(ruleError('correction_window_closed')));
    expect(await correctApproval({ correctOccurrence: closed }, { occurrenceId: 'o1', note: 'x' })).toEqual(fail(ruleError('correction_window_closed')));
    const down = vi.fn<CorrectionRepository['correctOccurrence']>(async () => fail(infrastructureError('offline')));
    expect((await correctApproval({ correctOccurrence: down }, { occurrenceId: 'o1', note: 'x' })).ok).toBe(false);
  });
});
