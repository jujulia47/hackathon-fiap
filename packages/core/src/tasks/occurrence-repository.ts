// Ports for occurrences. Read only for now: the actions come in blocks 3 and 4.
import type { RepositoryResult } from '../errors/repository-errors';
import type { LocalDate } from './local-date';
import type { Mark } from './mark';
import type { CanceledReason, OccurrenceStatus } from './occurrence-status';
import type { TaskCategory } from './task-repository';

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

/** An occurrence as the screens list it: with what the task looks like, read in the same query. */
export interface OccurrenceListItem extends Occurrence {
  task: { title: string; icon: string; category: TaskCategory; stepCount: number };
}

export interface OccurrenceRange {
  childIds: string[];
  /** Inclusive local dates. */
  from: LocalDate;
  to: LocalDate;
}

export interface OccurrenceRepository {
  /** Ordered by scheduled time, each with its task's title, icon and category. */
  listOccurrences(range: OccurrenceRange): RepositoryResult<OccurrenceListItem[]>;
}

/** An open realtime subscription. unsubscribe closes it; calling it twice is harmless. */
export interface ChildDaySubscription {
  unsubscribe(): Promise<void>;
}

/**
 * Realtime for the child's phone (ADR-009): tells when an occurrence or a task of this child changed,
 * so the screen reads its day again. It says only that something changed, not what: the list is read
 * again through listOccurrences, which applies the same rules as always.
 */
export interface ChildDayRepository {
  /**
   * onStatus says when the channel is live ('subscribed', also after a reconnection: a screen reads
   * its day again, since changes made while it was down are not replayed) or failed ('error').
   */
  subscribeToChildDay(
    childId: string,
    onChange: () => void,
    onStatus?: (status: ChildDayChannelStatus) => void,
  ): ChildDaySubscription;
}

export type ChildDayChannelStatus = 'subscribed' | 'error';
