// Correcting an approval (B4-3): the guardian sends a done occurrence back to the child, within the
// correction window (rules_config.correctionWindowHours, counted from the approval, or from the
// completion of a task without confirmation). The crystals are reversed; what the child already
// spent is absorbed by the family (the balance never goes below zero). The rule itself is the
// database's correct_occurrence (ADR-004); these shape the window, the preview and the result.
import { readAlreadyCorrectedDetail, type AlreadyCorrectedDetail } from '../errors/error-details';
import { ruleError, type RepositoryError, type RepositoryResult } from '../errors/repository-errors';
import { fail, ok, type Result } from '../errors/result';
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';
import type { Occurrence } from './occurrence-repository';
import { normalizeRevisionNote } from './revision-note';

const HOUR_MS = 3_600_000;

/** What a correction would reverse now, as correction_preview reads it. */
export interface CorrectionPreview {
  /** The credit of the occurrence not reversed yet; 0 when it had no crystals. */
  credit: number;
  /** The child's balance now. */
  balance: number;
}

/** What correct_occurrence did. */
export interface CorrectionOutcome {
  occurrence: Occurrence;
  /** Crystals reversed (the whole credit). */
  reversed: number;
  /** Of those, how many the family absorbed because the child had already spent them. */
  absorbed: number;
}

export interface CorrectOccurrenceInput {
  occurrenceId: string;
  /** Required, trimmed, at most revisionNoteMaxLength characters (the child reads it). */
  note: string;
}

export interface CorrectionRepository {
  getCorrectionPreview(occurrenceId: string): RepositoryResult<CorrectionPreview>;
  correctOccurrence(input: CorrectOccurrenceInput): RepositoryResult<CorrectionOutcome>;
}

/** How the reversal splits: what leaves the child's balance, and what the family absorbs. */
export interface CorrectionSplit {
  reversed: number;
  fromBalance: number;
  absorbed: number;
}

/** The same rule as correct_occurrence: the balance covers what it can, the family the rest. */
export function correctionSplit(credit: number, balance: number): CorrectionSplit {
  const reversed = Math.max(credit, 0);
  const fromBalance = Math.min(reversed, Math.max(balance, 0));
  return { reversed, fromBalance, absorbed: reversed - fromBalance };
}

/** The moment the window closes, or null when the occurrence cannot be corrected (not done). */
export function correctionWindowEndsAt(
  occurrence: Pick<Occurrence, 'status' | 'approvedAt' | 'doneAt'>,
  config: RulesConfig = DEFAULT_RULES_CONFIG,
): Date | null {
  if (occurrence.status !== 'done') return null;
  const since = occurrence.approvedAt ?? occurrence.doneAt;
  if (!since) return null;
  const start = Date.parse(since);
  if (Number.isNaN(start)) return null;
  return new Date(start + config.correctionWindowHours * HOUR_MS);
}

/** Whole minutes left to correct (at least 1 while open), or null when the window is closed. */
export function correctionMinutesLeft(
  occurrence: Pick<Occurrence, 'status' | 'approvedAt' | 'doneAt'>,
  now: Date,
  config: RulesConfig = DEFAULT_RULES_CONFIG,
): number | null {
  const ends = correctionWindowEndsAt(occurrence, config);
  if (!ends) return null;
  const left = ends.getTime() - now.getTime();
  return left > 0 ? Math.max(1, Math.floor(left / 60_000)) : null;
}

export type CorrectionResult =
  | ({ kind: 'corrected' } & CorrectionOutcome & { fromBalance: number })
  /** Another guardian corrected it first: their name, when, and the note sent. */
  | { kind: 'already_corrected'; detail: AlreadyCorrectedDetail | undefined };

/**
 * Corrects with the note checked first (normalizeRevisionNote, the same rule as the database): an
 * empty or too long note is invalid_input without calling. already_corrected is an outcome, not an
 * error; any other rule (correction_window_closed, invalid_transition) or the network is an error.
 */
export async function correctApproval(
  repository: Pick<CorrectionRepository, 'correctOccurrence'>,
  input: CorrectOccurrenceInput,
  config: RulesConfig = DEFAULT_RULES_CONFIG,
): Promise<Result<CorrectionResult, RepositoryError>> {
  const note = normalizeRevisionNote(input.note, config);
  if (!note.ok) return fail(ruleError('invalid_input'));
  const result = await repository.correctOccurrence({ occurrenceId: input.occurrenceId, note: note.note });
  if (result.ok) {
    const { reversed, absorbed } = result.value;
    return ok({ kind: 'corrected', ...result.value, fromBalance: reversed - absorbed });
  }
  if (result.error.kind === 'rule' && result.error.code === 'already_corrected') {
    return ok({ kind: 'already_corrected', detail: readAlreadyCorrectedDetail(result.error.detail) });
  }
  return result;
}
