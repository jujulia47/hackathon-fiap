// Use cases of the confirmation queue (B4-1): approving one or many, summarizing a batch, asking for
// a revision, and the queue grouped by child. The rules themselves stay in the database (ADR-004);
// these only shape the calls and the results for the screens.
import { readAlreadyApprovedDetail } from '../errors/error-details';
import { ruleError, type RepositoryError, type RepositoryResult } from '../errors/repository-errors';
import { fail, ok, type Result } from '../errors/result';
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';
import type {
  BatchApprovalItem,
  ConfirmationItem,
  ConfirmationOutcome,
  ConfirmationRepository,
  RequestRevisionInput,
} from './confirmation-repository';
import type { Occurrence } from './occurrence-repository';
import { normalizeRevisionNote } from './revision-note';
import type { RuleErrorCode } from './rule-errors';

/** What a batch did, for one sentence: "3 confirmadas. 1 já tinha sido confirmada por Ana às 19h02". */
export interface BatchApprovalSummary {
  /** Ids approved now. */
  approved: string[];
  /** Ids someone approved first, with who and when when the database said it. */
  alreadyApproved: { occurrenceId: string; approvedByName: string | null; approvedAt: string | null }[];
  /** Ids not found: another family's, or removed. */
  notFound: string[];
  /** Ids a rule refused otherwise (for example no longer awaiting confirmation). */
  failed: { occurrenceId: string; code: RuleErrorCode }[];
}

const EMPTY_SUMMARY: BatchApprovalSummary = { approved: [], alreadyApproved: [], notFound: [], failed: [] };

/** Groups the results of a batch by what happened, keeping their order. */
export function summarizeBatchApproval(items: readonly BatchApprovalItem[]): BatchApprovalSummary {
  const summary: BatchApprovalSummary = { approved: [], alreadyApproved: [], notFound: [], failed: [] };
  for (const item of items) {
    if (item.result === 'approved') summary.approved.push(item.occurrenceId);
    else if (item.result === 'already_approved') {
      summary.alreadyApproved.push({
        occurrenceId: item.occurrenceId,
        approvedByName: item.detail?.approvedByName ?? null,
        approvedAt: item.detail?.approvedAt ?? null,
      });
    } else if (item.code === 'not_found') summary.notFound.push(item.occurrenceId);
    else summary.failed.push({ occurrenceId: item.occurrenceId, code: item.code });
  }
  return summary;
}

/**
 * Approves the given occurrences in one call (approve_occurrences): each id once, in the order given.
 * Without ids, nothing is called. A rule error of the whole call (a child calling it) or an
 * infrastructure error comes back as the error; per-id outcomes come back in the summary.
 */
export async function approveConfirmations(
  repository: Pick<ConfirmationRepository, 'approveOccurrences'>,
  occurrenceIds: readonly string[],
): Promise<Result<BatchApprovalSummary, RepositoryError>> {
  const ids = [...new Set(occurrenceIds)];
  if (ids.length === 0) return ok(EMPTY_SUMMARY);
  const result = await repository.approveOccurrences(ids);
  return result.ok ? ok(summarizeBatchApproval(result.value)) : result;
}

/**
 * Approves one occurrence (approve_occurrence) and says it the same way as a batch: already_approved,
 * not_found and the other rule errors of that id become its outcome, not an error. Only an
 * infrastructure error (or a rule error about the caller, not_allowed_for_actor) is an error.
 */
export async function approveConfirmation(
  repository: Pick<ConfirmationRepository, 'approveOccurrence'>,
  occurrenceId: string,
): Promise<Result<BatchApprovalSummary, RepositoryError>> {
  const result = await repository.approveOccurrence(occurrenceId);
  if (result.ok) return ok(summarizeBatchApproval([{ occurrenceId, result: 'approved' }]));
  const error = result.error;
  if (error.kind !== 'rule' || error.code === 'not_allowed_for_actor') return result;
  const item: BatchApprovalItem =
    error.code === 'already_approved'
      ? { occurrenceId, result: 'already_approved', detail: readAlreadyApprovedDetail(error.detail) }
      : { occurrenceId, result: 'failed', code: error.code };
  return ok(summarizeBatchApproval([item]));
}

/**
 * Asks for a revision with the note checked first (normalizeRevisionNote, the same rule as the
 * database): an empty or too long note is invalid_input without calling the database; the note sent
 * is the trimmed one.
 */
export async function requestConfirmationRevision(
  repository: Pick<ConfirmationRepository, 'requestRevision'>,
  input: RequestRevisionInput,
  config: RulesConfig = DEFAULT_RULES_CONFIG,
): RepositoryResult<Occurrence> {
  const note = normalizeRevisionNote(input.note, config);
  if (!note.ok) return fail(ruleError('invalid_input'));
  return repository.requestRevision({ occurrenceId: input.occurrenceId, note: note.note });
}

export interface ConfirmationGroup<Child extends { id: string }> {
  child: Child;
  /** Oldest completion first. */
  items: ConfirmationItem[];
}

/**
 * The queue by child, in the order of the children given (the family's order); children with
 * nothing waiting are left out, and so are items of a child not in the list.
 */
export function groupConfirmationsByChild<Child extends { id: string }>(
  items: readonly ConfirmationItem[],
  children: readonly Child[],
): ConfirmationGroup<Child>[] {
  const byChild = new Map<string, ConfirmationItem[]>();
  for (const item of items) byChild.set(item.childId, [...(byChild.get(item.childId) ?? []), item]);
  return children.flatMap((child) => {
    const childItems = byChild.get(child.id);
    if (!childItems) return [];
    const sorted = [...childItems].sort((a, b) => Date.parse(a.awaitingConfirmationSince) - Date.parse(b.awaitingConfirmationSince));
    return [{ child, items: sorted }];
  });
}


/** Why an item left the queue while the guardian was looking at it (B4-2, the live queue). */
export type ConfirmationExit =
  | { reason: 'approved_by_guardian'; guardianId: string }
  /** By this guardian, in another tab or device. */
  | { reason: 'approved_by_me' }
  /** By the system, after waiting the confirmation window (24h). */
  | { reason: 'auto_approved' }
  | { reason: 'revision_requested' }
  | { reason: 'canceled' }
  /** Removed, or no longer readable, or in a state the queue does not explain. */
  | { reason: 'gone' };

/**
 * Why the occurrence left the queue, from where it stands now; null when it is still awaiting
 * confirmation (it did not leave). Without an outcome (not readable any more) it is gone.
 */
export function confirmationExit(outcome: ConfirmationOutcome | undefined, myProfileId: string | null): ConfirmationExit | null {
  if (!outcome) return { reason: 'gone' };
  switch (outcome.status) {
    case 'awaiting_confirmation':
      return null;
    case 'done':
      if (outcome.approvedBy === null) return { reason: 'auto_approved' };
      if (outcome.approvedBy === myProfileId) return { reason: 'approved_by_me' };
      return { reason: 'approved_by_guardian', guardianId: outcome.approvedBy };
    case 'in_review':
      return { reason: 'revision_requested' };
    case 'canceled':
      return { reason: 'canceled' };
    default:
      return { reason: 'gone' };
  }
}

/** The ids that were in the queue before and are not in it now, in their old order. */
export function leftTheQueue(before: readonly { id: string }[], now: readonly { id: string }[]): string[] {
  const still = new Set(now.map((item) => item.id));
  return before.filter((item) => !still.has(item.id)).map((item) => item.id);
}
