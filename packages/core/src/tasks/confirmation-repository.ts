// Port of the guardians' confirmation queue (B4-1): what waits for a guardian's confirmation, and the
// actions on it. Each action is a function in the database (ADR-004): approve_occurrence,
// approve_occurrences (one result per id) and request_revision.
import type { AlreadyApprovedDetail } from '../errors/error-details';
import type { RepositoryResult } from '../errors/repository-errors';
import type { Mark } from './mark';
import type { Occurrence, OccurrenceListItem } from './occurrence-repository';
import type { OccurrenceStatus } from './occurrence-status';
import type { RuleErrorCode } from './rule-errors';

/** An occurrence awaiting confirmation, with the mark it gets when approved (alone, reminded, helped). */
export interface ConfirmationItem extends OccurrenceListItem {
  status: 'awaiting_confirmation';
  /** ISO date-time: when the child completed it. */
  awaitingConfirmationSince: string;
  /** The mark settling gives it (markFor, the same rule as the database's occurrence_mark_for). */
  expectedMark: Mark;
}

/** The result of one id of a batch approval, as approve_occurrences returns it. */
export type BatchApprovalItem =
  | { occurrenceId: string; result: 'approved' }
  /** Someone approved it first; detail says who and when (undefined when the detail is malformed). */
  | { occurrenceId: string; result: 'already_approved'; detail: AlreadyApprovedDetail | undefined }
  /** A rule said no: not_found (another family's, or gone), invalid_transition (no longer awaiting). */
  | { occurrenceId: string; result: 'failed'; code: RuleErrorCode };

export interface RequestRevisionInput {
  occurrenceId: string;
  /** Required, trimmed, at most revisionNoteMaxLength characters (normalizeRevisionNote). */
  note: string;
}

/** Where an occurrence stands now: enough to say why it left the queue (confirmationExit). */
export interface ConfirmationOutcome {
  occurrenceId: string;
  status: OccurrenceStatus;
  /** The guardian who approved it; null when the system did (24h) or it is not approved. */
  approvedBy: string | null;
}

export interface ConfirmationRepository {
  /** The family's occurrences awaiting confirmation, oldest completion first. */
  listAwaitingConfirmation(): RepositoryResult<ConfirmationItem[]>;
  approveOccurrence(occurrenceId: string): RepositoryResult<Occurrence>;
  /** One result per id, in order; a failing id does not undo the others. */
  approveOccurrences(occurrenceIds: string[]): RepositoryResult<BatchApprovalItem[]>;
  /** Back to the child as "Vamos ajustar?", with the note. */
  requestRevision(input: RequestRevisionInput): RepositoryResult<Occurrence>;
  /** The state of these occurrences now; ids the guardian cannot read (gone) are left out. */
  listConfirmationOutcomes(occurrenceIds: string[]): RepositoryResult<ConfirmationOutcome[]>;
}
