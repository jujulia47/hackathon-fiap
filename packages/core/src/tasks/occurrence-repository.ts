// Port for occurrences. Read only for now: the actions come in blocks 3 and 4.
import type { RepositoryResult } from '../errors/repository-errors';
import type { LocalDate } from './local-date';
import type { Mark } from './mark';
import type { CanceledReason, OccurrenceStatus } from './occurrence-status';

export interface Occurrence {
  id: string;
  taskId: string;
  childId: string;
  /** Local date in the family's timezone. */
  day: LocalDate;
  /** ISO date-time. */
  scheduledAt: string;
  status: OccurrenceStatus;
  crystals: number;
  needsConfirmation: boolean;
  postponeCount: number;
  childPostponeCount: number;
  remindersSent: number;
  revisionCount: number;
  revisionNote: string | null;
  correctionCount: number;
  mark: Mark | null;
  completedStepPositions: number[];
  doneAt: string | null;
  approvedAt: string | null;
  approvedBy: string | null;
  awaitingConfirmationSince: string | null;
  pausedAt: string | null;
  reviewStartedOn: LocalDate | null;
  canceledReason: CanceledReason | null;
  version: number;
}

export interface OccurrenceRange {
  childIds: string[];
  /** Inclusive local dates. */
  from: LocalDate;
  to: LocalDate;
}

export interface OccurrenceRepository {
  /** Ordered by scheduled time. */
  listOccurrences(range: OccurrenceRange): RepositoryResult<Occurrence[]>;
}
