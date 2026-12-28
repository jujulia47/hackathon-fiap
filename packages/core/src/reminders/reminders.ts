// The child's reminders on the phone (B4-6, ADR-010): local notifications planned from today's
// occurrences and now, so they work offline. The core decides what should be scheduled; the phone
// only applies the difference to what the system already has (diffReminders). Each reminder has a
// stable id, so planning again never duplicates one.
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';
import { arrangeChildDay, type ChoiceDay } from '../tasks/choice-groups';
import type { OccurrenceListItem } from '../tasks/occurrence-repository';
import { localDateTimeIn } from '../tasks/postpone-times';

/** Every id this app schedules starts with it: the phone never touches another notification. */
export const REMINDER_ID_PREFIX = 'reminder:';

/**
 * due: at the time of a task to do (the new time once postponed). paused: some minutes after a pause
 * ("Quer retomar ou adiar?"). choice: an "Escolha 1 de 3" not chosen yet, at its earliest option.
 * own: a teen's own reminder (block 7; the model is ready, the list is empty for now).
 */
export type ReminderKind = 'due' | 'paused' | 'choice' | 'own';

export interface PlannedReminder {
  /** Stable: the same occurrence and kind give the same id, so a reminder is replaced, never doubled. */
  id: string;
  kind: ReminderKind;
  /** ISO instant. */
  at: string;
  /** The task's (or the group's, or the reminder's) title: the only data of the child it shows. */
  title: string;
  /** The screen a tap opens: the task, or "Meu dia" for a choice. */
  path: string;
}

/** A teen's own reminder (block 7): a title and a time, optionally about an occurrence. */
export interface OwnReminder {
  id: string;
  title: string;
  /** ISO instant. */
  at: string;
  occurrenceId?: string | null;
}

export interface FocusWindow {
  startedAt: Date;
  /** null while focus mode is on. */
  endedAt: Date | null;
}

export interface ReminderPlanInput {
  /** The child's occurrences of today, as "Meu dia" reads them. */
  occurrences: readonly OccurrenceListItem[];
  choiceDays: readonly ChoiceDay[];
  now: Date;
  /** The family's time zone. */
  timeZone: string;
  ownReminders?: readonly OwnReminder[];
  /**
   * The focus mode that just ended: the app's reminders do not show while it is on, so those whose
   * time fell inside it come again right after it, if they still apply (the task is still to do or
   * paused, the group still not chosen).
   */
  focus?: FocusWindow | null;
  config?: RulesConfig;
}

/** After focus mode: the reminders that fell inside it come this many seconds after it ends. */
export const FOCUS_CATCH_UP_SECONDS = 5;

/** At most this many reminders scheduled at once (iOS keeps 64 pending; Android allows more). */
export const MAX_SCHEDULED_REMINDERS = 50;

const reminderId = (kind: ReminderKind, id: string) =>
  kind === 'due' || kind === 'paused' ? `${REMINDER_ID_PREFIX}occurrence:${id}:${kind}` : `${REMINDER_ID_PREFIX}${kind}:${id}`;

const taskPath = (occurrenceId: string) => `/task/${occurrenceId}`;
const HOME_PATH = '/home';

/** What should be scheduled now, earliest first. Past times are left out (the screen shows them). */
export function planReminders({
  occurrences,
  choiceDays,
  now,
  timeZone,
  ownReminders = [],
  focus = null,
  config = DEFAULT_RULES_CONFIG,
}: ReminderPlanInput): PlannedReminder[] {
  const today = localDateTimeIn(now, timeZone).date;
  const todays = occurrences.filter((occurrence) => occurrence.day === today && occurrence.status !== 'canceled');
  const candidates: PlannedReminder[] = [];

  for (const entry of arrangeChildDay(todays, choiceDays)) {
    if (entry.kind === 'choice') {
      candidates.push({ id: reminderId('choice', entry.choiceDay.id), kind: 'choice', at: entry.scheduledAt, title: entry.title, path: HOME_PATH });
      continue;
    }
    const { occurrence } = entry;
    if (occurrence.status === 'todo') {
      candidates.push({ id: reminderId('due', occurrence.id), kind: 'due', at: occurrence.scheduledAt, title: occurrence.task.title, path: taskPath(occurrence.id) });
    } else if (occurrence.status === 'paused' && occurrence.pausedAt) {
      const at = new Date(Date.parse(occurrence.pausedAt) + config.pausedReminderMinutes * 60_000).toISOString();
      candidates.push({ id: reminderId('paused', occurrence.id), kind: 'paused', at, title: occurrence.task.title, path: taskPath(occurrence.id) });
    }
  }
  for (const own of ownReminders) {
    candidates.push({
      id: reminderId('own', own.id),
      kind: 'own',
      at: own.at,
      title: own.title,
      path: own.occurrenceId ? taskPath(own.occurrenceId) : HOME_PATH,
    });
  }

  // Inside a focus mode that ended: once more, right after it (and no more once that moment passed;
  // the app keeps the last window, so planning again in those seconds keeps the same reminder).
  const catchUpAt = focus?.endedAt ? new Date(focus.endedAt.getTime() + FOCUS_CATCH_UP_SECONDS * 1000) : null;
  const planned = candidates.flatMap((reminder): PlannedReminder[] => {
    const time = Date.parse(reminder.at);
    if (focus && catchUpAt && time >= focus.startedAt.getTime() && time <= now.getTime()) {
      return catchUpAt.getTime() > now.getTime() ? [{ ...reminder, at: catchUpAt.toISOString() }] : [];
    }
    // Only what is still ahead, and today: the day close takes care of the rest.
    if (time <= now.getTime() || localDateTimeIn(new Date(time), timeZone).date !== today) return [];
    return [reminder];
  });

  return planned.sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id)).slice(0, MAX_SCHEDULED_REMINDERS);
}

/** What the system has: the id and the signature the app stored with it. */
export interface ScheduledReminder {
  id: string;
  signature: string;
}

/** Changes when anything the child would see or the time changes. */
export function reminderSignature(reminder: PlannedReminder): string {
  return [reminder.kind, reminder.at, reminder.title, reminder.path].join('|');
}

export interface ReminderDiff {
  /** New or changed: scheduled with their id (a changed one is canceled first). */
  schedule: PlannedReminder[];
  /** The app's reminders that no longer apply, or changed. */
  cancel: string[];
}

/** The difference between the plan and what the system has. Others' notifications are left alone. */
export function diffReminders(planned: readonly PlannedReminder[], scheduled: readonly ScheduledReminder[]): ReminderDiff {
  const ours = scheduled.filter((item) => item.id.startsWith(REMINDER_ID_PREFIX));
  const current = new Map(ours.map((item) => [item.id, item.signature]));
  const wanted = new Map(planned.map((reminder) => [reminder.id, reminder]));
  const schedule = planned.filter((reminder) => current.get(reminder.id) !== reminderSignature(reminder));
  const cancel = ours
    .filter((item) => !wanted.has(item.id) || item.signature !== reminderSignature(wanted.get(item.id)!))
    .map((item) => item.id);
  return { schedule, cancel };
}
