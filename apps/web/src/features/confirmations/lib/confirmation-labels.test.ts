import type { BatchApprovalSummary } from '@hackathon/core';
import { describe, expect, it } from 'vitest';
import { approvalResultMessage, clockLabel, completedAtLabel } from './confirmation-labels';

const SAO_PAULO = 'America/Sao_Paulo';
const NOW = new Date('2026-12-22T23:00:00Z'); // 20h of 22/12 in São Paulo
const summary = (changes: Partial<BatchApprovalSummary> = {}): BatchApprovalSummary => ({
  approved: [],
  alreadyApproved: [],
  notFound: [],
  failed: [],
  ...changes,
});

describe('clockLabel', () => {
  it('"19h02", and "19h" on the hour, in the family\'s time zone', () => {
    expect(clockLabel('2026-12-22T22:02:00Z', SAO_PAULO)).toBe('19h02');
    expect(clockLabel('2026-12-22T22:00:00Z', SAO_PAULO)).toBe('19h');
    expect(clockLabel('2026-12-22T03:05:00Z', SAO_PAULO)).toBe('0h05');
  });
});

describe('completedAtLabel', () => {
  it('today, yesterday, or the date, by the family\'s day', () => {
    expect(completedAtLabel('2026-12-22T22:02:00Z', SAO_PAULO, NOW)).toBe('Concluída hoje às 19h02');
    // 01h30 UTC of the 22nd is still the 21st in São Paulo.
    expect(completedAtLabel('2026-12-22T01:30:00Z', SAO_PAULO, NOW)).toBe('Concluída ontem às 22h30');
    expect(completedAtLabel('2026-12-20T11:00:00Z', SAO_PAULO, NOW)).toBe('Concluída em 20/12/2026 às 8h');
  });
});

describe('approvalResultMessage', () => {
  it('a batch: how many now, and the one already approved by whom and when', () => {
    expect(
      approvalResultMessage(
        summary({
          approved: ['a', 'b', 'c'],
          alreadyApproved: [{ occurrenceId: 'd', approvedByName: 'Ana', approvedAt: '2026-12-22T22:02:00Z' }],
        }),
        SAO_PAULO,
      ),
    ).toBe('3 confirmadas. 1 já tinha sido confirmada por Ana às 19h02.');
  });

  it('one item approved now says its title', () => {
    expect(approvalResultMessage(summary({ approved: ['a'] }), SAO_PAULO, 'Arrumar a mochila')).toBe('Confirmada: Arrumar a mochila.');
    expect(approvalResultMessage(summary({ approved: ['a'] }), SAO_PAULO)).toBe('1 confirmada.');
  });

  it('the automatic approval, several already approved, not found and changed', () => {
    expect(
      approvalResultMessage(summary({ alreadyApproved: [{ occurrenceId: 'a', approvedByName: null, approvedAt: '2026-12-22T22:00:00Z' }] }), SAO_PAULO),
    ).toBe('1 já tinha sido confirmada automaticamente às 19h.');
    expect(
      approvalResultMessage(
        summary({
          approved: ['x'],
          alreadyApproved: [
            { occurrenceId: 'a', approvedByName: 'Ana', approvedAt: '2026-12-22T22:00:00Z' },
            { occurrenceId: 'b', approvedByName: 'Bruno', approvedAt: '2026-12-22T22:01:00Z' },
          ],
          notFound: ['c', 'd'],
          failed: [{ occurrenceId: 'e', code: 'invalid_transition' }],
        }),
        SAO_PAULO,
        'Arrumar a mochila',
      ),
    ).toBe(
      '1 confirmada. 2 já tinham sido confirmadas por outra pessoa. 2 não foram encontradas: podem ter sido removidas. 1 mudou de estado e não foi confirmada.',
    );
    expect(approvalResultMessage(summary({ alreadyApproved: [{ occurrenceId: 'a', approvedByName: null, approvedAt: null }] }), SAO_PAULO)).toBe(
      '1 já tinha sido confirmada.',
    );
  });
});
