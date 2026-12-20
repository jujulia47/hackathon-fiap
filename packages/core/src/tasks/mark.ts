// Mark a done occurrence gets, from how much support the child needed.
// Priority: helped > reminded > independent.
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';

export const MARKS = ['independent', 'reminded', 'helped'] as const;

export type Mark = (typeof MARKS)[number];

export interface MarkSignals {
  /** The child asked for help during the occurrence. */
  helpRequested: boolean;
  /**
   * Times the child postponed the occurrence. A guardian's postpone does not count, as with
   * the daily postpone limit.
   */
  childPostpones: number;
  /** Reminders sent for the occurrence. */
  remindersSent: number;
  /** Times it went to in_review, including the ones that came from a correction. */
  revisions: number;
}

export function markFor(signals: MarkSignals, config: RulesConfig = DEFAULT_RULES_CONFIG): Mark {
  if (signals.helpRequested) return 'helped';
  if (
    signals.childPostpones > 0 ||
    signals.remindersSent >= config.remindersForRemindedMark ||
    signals.revisions > 0
  ) {
    return 'reminded';
  }
  return 'independent';
}
