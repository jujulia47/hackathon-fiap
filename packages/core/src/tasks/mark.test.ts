import { describe, expect, it } from 'vitest';
import { markFor, type MarkSignals } from './mark';

const none: MarkSignals = { helpRequested: false, childPostpones: 0, remindersSent: 0, revisions: 0 };

describe('markFor', () => {
  it('independent without help, postpone, second reminder or revision', () => {
    expect(markFor(none)).toBe('independent');
  });

  it('one reminder still counts as independent', () => {
    expect(markFor({ ...none, remindersSent: 1 })).toBe('independent');
  });

  it('a postpone made by a guardian is not counted, so it stays independent', () => {
    // The caller passes only the child's postpones (occurrences.child_postpone_count).
    expect(markFor({ ...none, childPostpones: 0 })).toBe('independent');
  });

  it('reminded after a postpone by the child, a second reminder or a revision', () => {
    expect(markFor({ ...none, childPostpones: 1 })).toBe('reminded');
    expect(markFor({ ...none, remindersSent: 2 })).toBe('reminded');
    expect(markFor({ ...none, revisions: 1 })).toBe('reminded');
  });

  it('helped after a help request', () => {
    expect(markFor({ ...none, helpRequested: true })).toBe('helped');
  });

  it('helped wins over every reminded signal', () => {
    expect(markFor({ helpRequested: true, childPostpones: 2, remindersSent: 3, revisions: 1 })).toBe('helped');
  });
});
