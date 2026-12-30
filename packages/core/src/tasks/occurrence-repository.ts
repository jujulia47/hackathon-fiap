// Ports for occurrences: the lists, the child's actions on one (block 3) and their Realtime.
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
  /**
   * An "Escolha 1 de 3" group closed without a choice: this option became the group's not_done
   * (it counts only in its primary skill). Left out by screens and fakes that do not need it.
   */
  missedChoice?: boolean;
  version: number;
}

/** An occurrence as the screens list it: with what the task looks like, read in the same query. */
export interface OccurrenceListItem extends Occurrence {
  task: {
    title: string;
    icon: string;
    category: TaskCategory;
    stepCount: number;
    /** The choice group of the task (B4-4), and the option's place in it; left out when not in one. */
    choiceGroupId?: string | null;
    choicePosition?: number | null;
  };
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

/** A step of the task, as the guided task shows it. Positions start at 0. */
export interface OccurrenceStep {
  position: number;
  text: string;
}

/** A child's help request: an event, not a status (the occurrence stays in progress). */
export interface HelpRequest {
  id: string;
  occurrenceId: string;
  /** The step the child was on, if any. */
  stepPosition: number | null;
  createdAt: string;
  /** Set when a guardian attends it. */
  attendedAt: string | null;
}

/** One occurrence with what the guided task needs: the steps, the suggested time and the help requests. */
export interface OccurrenceDetail extends Occurrence {
  task: {
    title: string;
    icon: string;
    category: TaskCategory;
    steps: OccurrenceStep[];
    /** Suggested time; null when the guardians chose no timer. */
    timerMinutes: number | null;
  };
  /** Oldest first. */
  helpRequests: HelpRequest[];
}

export interface MarkStepInput {
  occurrenceId: string;
  position: number;
  done: boolean;
}

export interface RequestHelpInput {
  occurrenceId: string;
  /** The step the child is on; null when the task has no steps or all are done. */
  stepPosition: number | null;
}

/**
 * The child's actions on an occurrence (ADR-004: each one a function in the database, which checks
 * the transition and the actor). Each returns the occurrence as it is after the action.
 */
export interface OccurrenceActionsRepository {
  getOccurrence(occurrenceId: string): RepositoryResult<OccurrenceDetail>;
  startOccurrence(occurrenceId: string): RepositoryResult<Occurrence>;
  pauseOccurrence(occurrenceId: string): RepositoryResult<Occurrence>;
  resumeOccurrence(occurrenceId: string): RepositoryResult<Occurrence>;
  completeOccurrence(occurrenceId: string): RepositoryResult<Occurrence>;
  adjustOccurrence(occurrenceId: string): RepositoryResult<Occurrence>;
  markStep(input: MarkStepInput): RepositoryResult<Occurrence>;
  requestHelp(input: RequestHelpInput): RepositoryResult<HelpRequest>;
  /**
   * B5-1: the focus mode stayed open until the suggested time ended (the task in progress, with a
   * suggested time). True when it earned Concentração now; it is earned once.
   */
  finishFocus(occurrenceId: string): RepositoryResult<boolean>;
}

/**
 * Realtime for one occurrence (ADR-009): its own changes (approval, revision, cancel by the
 * guardians) and those of its help requests (attended). Like the child's day, it only says that
 * something changed.
 */
export interface OccurrenceLiveRepository {
  subscribeToOccurrence(
    occurrenceId: string,
    onChange: () => void,
    onStatus?: (status: ChildDayChannelStatus) => void,
  ): ChildDaySubscription;
}
