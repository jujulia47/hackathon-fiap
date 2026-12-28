// The phone's side of the reminders (B4-6, ADR-010): expo-notifications behind a few functions. The
// core decides what to schedule (planReminders) and the difference (diffReminders); here the
// difference is applied, with the Android channel, the foreground handler (focus mode hides the
// app's reminders) and the permission.
import {
  diffReminders,
  REMINDER_ID_PREFIX,
  reminderSignature,
  type PlannedReminder,
  type ScheduledReminder,
} from '@hackathon/core';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { isFocusActive } from '@/lib/reminders/focus-state';
import { messages } from '@/messages/pt-BR';

const text = messages.reminders;

/** The Android channel of the task reminders (its own, so the person can tune it in the settings). */
export const REMINDER_CHANNEL_ID = 'task-reminders';

/**
 * The reminders' sound. The system's default for now; the app's own sounds are a preference of
 * block 6, which plugs in here (a sound name the channel and the content take).
 */
export function reminderSound(): string {
  return 'default';
}

export type NotificationPermission = 'granted' | 'denied' | 'undetermined';

/** The permission, and whether the system would still ask (false: only the settings can turn it on). */
export async function readPermission(): Promise<{ status: NotificationPermission; canAskAgain: boolean }> {
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  return { status: status as NotificationPermission, canAskAgain };
}

/** Asks once; the answer is the system's dialog. */
export async function askPermission(): Promise<NotificationPermission> {
  // Android 13+ only asks once a channel exists.
  await ensureChannel();
  const { status } = await Notifications.requestPermissionsAsync();
  return status as NotificationPermission;
}

let channelReady: Promise<unknown> | null = null;

function ensureChannel() {
  if (Platform.OS !== 'android') return Promise.resolve();
  channelReady ??= Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: text.channel,
    description: text.channelDescription,
    importance: AndroidImportance.HIGH,
    sound: reminderSound(),
  }).catch(() => {
    channelReady = null;
  });
  return channelReady;
}

/**
 * Once, when the app starts: the channel and the foreground handler. With the app open, a reminder
 * shows as a banner with sound, except in focus mode, when the app's reminders stay hidden (the
 * reminders' sync brings back what fell inside it when focus mode ends).
 */
export function setUpReminders() {
  void ensureChannel();
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const ours = notification.request.identifier.startsWith(REMINDER_ID_PREFIX);
      const show = !(ours && isFocusActive());
      return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
    },
  });
}

/** What a reminder says: the first name and the task's title, nothing more about the child. */
export function reminderContent(reminder: PlannedReminder, firstName: string): Notifications.NotificationContentInput {
  const copy = text[reminder.kind];
  return {
    title: copy.title(reminder.title),
    body: copy.body(firstName),
    sound: reminderSound(),
    // The signature tells the next sync whether this one changed; the path is what a tap opens.
    data: { path: reminder.path, signature: reminderSignature(reminder) },
  };
}

async function readScheduled(): Promise<ScheduledReminder[]> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  return all.map((request) => ({
    id: request.identifier,
    signature: typeof request.content.data?.signature === 'string' ? request.content.data.signature : '',
  }));
}

/**
 * Applies the plan: cancels what no longer applies or changed, schedules what is new or changed,
 * each with its stable id (scheduling an id again replaces it, so nothing doubles).
 */
export async function applyReminders(planned: readonly PlannedReminder[], firstName: string): Promise<void> {
  await ensureChannel();
  const { schedule, cancel } = diffReminders(planned, await readScheduled());
  await Promise.all(cancel.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
  for (const reminder of schedule) {
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.id,
      content: reminderContent(reminder, firstName),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(reminder.at), channelId: REMINDER_CHANNEL_ID },
    });
  }
}

/** Without the permission, or once the phone is no one's: none of the app's reminders stays. */
export async function cancelAllReminders(): Promise<void> {
  await applyReminders([], '');
}

/** Development only: a reminder in some seconds, to check the notifications on the phone. */
export async function scheduleTestReminder(seconds: number, title: string, body: string): Promise<void> {
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    // Not the reminders' prefix: the sync never cancels it.
    identifier: 'dev-test-reminder',
    content: { title, body, sound: reminderSound(), data: { path: '/home' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: REMINDER_CHANNEL_ID },
  });
}

/** The path a tapped notification opens (the task, or "Meu dia"); null for anything else. */
export function pathOf(response: Notifications.NotificationResponse | null): string | null {
  const path = response?.notification.request.content.data?.path;
  return typeof path === 'string' && path.startsWith('/') ? path : null;
}
