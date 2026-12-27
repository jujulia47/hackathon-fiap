import { describe, expect, it, vi } from 'vitest';
import { infrastructureError, ruleError } from '../errors/repository-errors';
import { fail, ok } from '../errors/result';
import { DEFAULT_RULES_CONFIG } from '../rules-config';
import type {
  BatchApprovalItem,
  ConfirmationItem,
  ConfirmationOutcome,
  ConfirmationRepository,
} from './confirmation-repository';
import {
  approveConfirmation,
  approveConfirmations,
  confirmationExit,
  groupConfirmationsByChild,
  leftTheQueue,
  requestConfirmationRevision,
  summarizeBatchApproval,
} from './confirmations';
import type { Occurrence } from './occurrence-repository';

const AT = '2026-12-22T22:02:00.000Z';
const occurrence = { id: 'o1', status: 'done' } as Occurrence;

describe('summarizeBatchApproval', () => {
  it('groups each id by what happened, in order', () => {
    const items: BatchApprovalItem[] = [
      { occurrenceId: 'a', result: 'approved' },
      { occurrenceId: 'b', result: 'already_approved', detail: { approvedBy: 'p2', approvedByName: 'Ana', approvedAt: AT } },
      { occurrenceId: 'c', result: 'approved' },
      { occurrenceId: 'd', result: 'failed', code: 'not_found' },
      { occurrenceId: 'e', result: 'failed', code: 'invalid_transition' },
      { occurrenceId: 'f', result: 'already_approved', detail: undefined },
    ];
    expect(summarizeBatchApproval(items)).toEqual({
      approved: ['a', 'c'],
      alreadyApproved: [
        { occurrenceId: 'b', approvedByName: 'Ana', approvedAt: AT },
        { occurrenceId: 'f', approvedByName: null, approvedAt: null },
      ],
      notFound: ['d'],
      failed: [{ occurrenceId: 'e', code: 'invalid_transition' }],
    });
  });

  it('the system approval has no name', () => {
    const summary = summarizeBatchApproval([
      { occurrenceId: 'a', result: 'already_approved', detail: { approvedBy: null, approvedByName: null, approvedAt: AT } },
    ]);
    expect(summary.alreadyApproved).toEqual([{ occurrenceId: 'a', approvedByName: null, approvedAt: AT }]);
  });
});

describe('approveConfirmations', () => {
  it('calls the batch once, each id once and in order, and summarizes', async () => {
    const approveOccurrences = vi.fn<ConfirmationRepository['approveOccurrences']>(async (ids) =>
      ok(ids.map((occurrenceId) => ({ occurrenceId, result: 'approved' as const }))),
    );
    const result = await approveConfirmations({ approveOccurrences }, ['a', 'b', 'a']);
    expect(approveOccurrences).toHaveBeenCalledWith(['a', 'b']);
    expect(result).toEqual(ok({ approved: ['a', 'b'], alreadyApproved: [], notFound: [], failed: [] }));
  });

  it('without ids, calls nothing', async () => {
    const approveOccurrences = vi.fn<ConfirmationRepository['approveOccurrences']>();
    expect(await approveConfirmations({ approveOccurrences }, [])).toEqual(
      ok({ approved: [], alreadyApproved: [], notFound: [], failed: [] }),
    );
    expect(approveOccurrences).not.toHaveBeenCalled();
  });

  it('an error of the whole call (a child, the network) comes back as the error', async () => {
    const refused = fail(ruleError('not_allowed_for_actor'));
    expect(await approveConfirmations({ approveOccurrences: async () => refused }, ['a'])).toEqual(refused);
    const down = fail(infrastructureError(new Error('offline')));
    expect(await approveConfirmations({ approveOccurrences: async () => down }, ['a'])).toEqual(down);
  });
});

describe('approveConfirmation', () => {
  it('approved', async () => {
    expect(await approveConfirmation({ approveOccurrence: async () => ok(occurrence) }, 'o1')).toEqual(
      ok({ approved: ['o1'], alreadyApproved: [], notFound: [], failed: [] }),
    );
  });

  it('already approved: who and when, read from the detail', async () => {
    const result = await approveConfirmation(
      { approveOccurrence: async () => fail(ruleError('already_approved', { approvedBy: 'p2', approvedByName: 'Ana', approvedAt: AT })) },
      'o1',
    );
    expect(result).toEqual(
      ok({ approved: [], alreadyApproved: [{ occurrenceId: 'o1', approvedByName: 'Ana', approvedAt: AT }], notFound: [], failed: [] }),
    );
  });

  it('not found and other rules of the item become its outcome', async () => {
    expect(await approveConfirmation({ approveOccurrence: async () => fail(ruleError('not_found')) }, 'o1')).toEqual(
      ok({ approved: [], alreadyApproved: [], notFound: ['o1'], failed: [] }),
    );
    expect(await approveConfirmation({ approveOccurrence: async () => fail(ruleError('invalid_transition')) }, 'o1')).toEqual(
      ok({ approved: [], alreadyApproved: [], notFound: [], failed: [{ occurrenceId: 'o1', code: 'invalid_transition' }] }),
    );
  });

  it('a caller not allowed, or the network, is an error', async () => {
    const refused = fail(ruleError('not_allowed_for_actor'));
    expect(await approveConfirmation({ approveOccurrence: async () => refused }, 'o1')).toEqual(refused);
    const down = fail(infrastructureError('offline'));
    expect(await approveConfirmation({ approveOccurrence: async () => down }, 'o1')).toEqual(down);
  });
});

describe('requestConfirmationRevision', () => {
  it('sends the trimmed note', async () => {
    const requestRevision = vi.fn<ConfirmationRepository['requestRevision']>(async () => ok(occurrence));
    await requestConfirmationRevision({ requestRevision }, { occurrenceId: 'o1', note: '  Faltou o tênis.  ' });
    expect(requestRevision).toHaveBeenCalledWith({ occurrenceId: 'o1', note: 'Faltou o tênis.' });
  });

  it.each([
    ['empty', '   '],
    ['too long', 'a'.repeat(DEFAULT_RULES_CONFIG.revisionNoteMaxLength + 1)],
  ])('a note %s is invalid_input without calling the database', async (_case, note) => {
    const requestRevision = vi.fn<ConfirmationRepository['requestRevision']>();
    expect(await requestConfirmationRevision({ requestRevision }, { occurrenceId: 'o1', note })).toEqual(fail(ruleError('invalid_input')));
    expect(requestRevision).not.toHaveBeenCalled();
  });

  it('exactly the limit is accepted', async () => {
    const requestRevision = vi.fn<ConfirmationRepository['requestRevision']>(async () => ok(occurrence));
    const note = 'á'.repeat(DEFAULT_RULES_CONFIG.revisionNoteMaxLength);
    expect((await requestConfirmationRevision({ requestRevision }, { occurrenceId: 'o1', note })).ok).toBe(true);
  });
});

describe('groupConfirmationsByChild', () => {
  const item = (id: string, childId: string, since: string) =>
    ({ id, childId, awaitingConfirmationSince: since }) as ConfirmationItem;

  it("follows the children's order, oldest completion first, and leaves out children with nothing and unknown children", () => {
    const groups = groupConfirmationsByChild(
      [
        item('b2', 'bia', '2026-12-22T21:00:00Z'),
        item('l1', 'lia', '2026-12-22T20:00:00Z'),
        item('b1', 'bia', '2026-12-22T19:00:00Z'),
        item('x1', 'gone', '2026-12-22T18:00:00Z'),
      ],
      [{ id: 'lia' }, { id: 'pedro' }, { id: 'bia' }],
    );
    expect(groups.map(({ child, items }) => [child.id, items.map((i) => i.id)])).toEqual([
      ['lia', ['l1']],
      ['bia', ['b1', 'b2']],
    ]);
  });
});

describe('confirmationExit', () => {
  const outcome = (status: ConfirmationOutcome['status'], approvedBy: string | null = null): ConfirmationOutcome => ({
    occurrenceId: 'o1',
    status,
    approvedBy,
  });

  it('still awaiting: it did not leave', () => {
    expect(confirmationExit(outcome('awaiting_confirmation'), 'ana')).toBeNull();
  });

  it('approved by another guardian, by me (another tab) or by the system', () => {
    expect(confirmationExit(outcome('done', 'bruno'), 'ana')).toEqual({ reason: 'approved_by_guardian', guardianId: 'bruno' });
    expect(confirmationExit(outcome('done', 'ana'), 'ana')).toEqual({ reason: 'approved_by_me' });
    expect(confirmationExit(outcome('done', null), 'ana')).toEqual({ reason: 'auto_approved' });
  });

  it('revision, cancel, gone and any other state', () => {
    expect(confirmationExit(outcome('in_review'), 'ana')).toEqual({ reason: 'revision_requested' });
    expect(confirmationExit(outcome('canceled'), 'ana')).toEqual({ reason: 'canceled' });
    expect(confirmationExit(undefined, 'ana')).toEqual({ reason: 'gone' });
    expect(confirmationExit(outcome('todo'), 'ana')).toEqual({ reason: 'gone' });
  });

  it('without knowing who I am, a guardian approval is someone else’s', () => {
    expect(confirmationExit(outcome('done', 'ana'), null)).toEqual({ reason: 'approved_by_guardian', guardianId: 'ana' });
  });
});

describe('leftTheQueue', () => {
  it('the ids that were there and are not any more, in their old order', () => {
    expect(leftTheQueue([{ id: 'a' }, { id: 'b' }, { id: 'c' }], [{ id: 'c' }, { id: 'd' }])).toEqual(['a', 'b']);
    expect(leftTheQueue([], [{ id: 'a' }])).toEqual([]);
  });
});
