import { beforeEach, describe, expect, it } from '@jest/globals';
import type { PlannedReminder } from '@hackathon/core';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { endFocus, startFocus } from '@/lib/reminders/focus-state';
import { applyReminders, REMINDER_CHANNEL_ID, reminderContent, setUpReminders } from '@/lib/reminders/notifications';
import { messages } from '@/messages/pt-BR';
import { notificationsMock } from '@/testing/notifications';

const notifications = notificationsMock();
const text = messages.reminders;

const due: PlannedReminder = { id: 'reminder:occurrence:a:due', kind: 'due', at: '2026-12-22T22:00:00.000Z', title: 'Preparar a mochila', path: '/task/a' };
const paused: PlannedReminder = { id: 'reminder:occurrence:b:paused', kind: 'paused', at: '2026-12-22T13:20:00.000Z', title: 'Ler', path: '/task/b' };
const choice: PlannedReminder = { id: 'reminder:choice:c', kind: 'choice', at: '2026-12-22T19:00:00.000Z', title: 'Ajudar em casa', path: '/home' };

const present = (identifier: string) =>
  notifications.state.handler?.handleNotification({ request: { identifier, content: {}, trigger: null }, date: 0 });

beforeEach(() => {
  notifications.reset('granted');
  Platform.OS = 'android';
});

describe('the reminders on the phone', () => {
  it('Android: their own channel, "Lembretes das tarefas", high importance, the system\'s sound (block 6 plugs in here)', async () => {
    setUpReminders();
    await applyReminders([], 'Luísa');
    expect(notifications.state.channels.get(REMINDER_CHANNEL_ID)).toEqual({
      name: text.channel,
      description: text.channelDescription,
      importance: AndroidImportance.HIGH,
      sound: 'default',
    });
  });

  it('what each says: the first name and the title, in the DS tone', () => {
    expect(reminderContent(due, 'Luísa')).toMatchObject({ title: 'Agora: Preparar a mochila', body: text.due.body('Luísa'), data: { path: '/task/a' } });
    expect(reminderContent(paused, 'Luísa')).toMatchObject({ title: text.paused.title('Ler'), body: 'Quer retomar ou adiar?' });
    expect(reminderContent(choice, 'Luísa')).toMatchObject({ title: 'Você escolhe: Ajudar em casa', data: { path: '/home' } });
  });

  it('applying the same plan twice schedules nothing the second time; a change replaces under the same id', async () => {
    await applyReminders([due, paused], 'Luísa');
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    await applyReminders([due, paused], 'Luísa');
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);

    await applyReminders([{ ...due, at: '2026-12-22T22:30:00.000Z' }], 'Luísa');
    expect(notifications.scheduled().map((request) => request.identifier)).toEqual([due.id]);
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(paused.id);
  });

  it('focus mode hides only the app\'s reminders, and only while it is on', async () => {
    setUpReminders();
    expect(await present(due.id)).toMatchObject({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false });
    startFocus();
    expect(await present(due.id)).toMatchObject({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false });
    expect(await present('someone-else')).toMatchObject({ shouldShowBanner: true });
    endFocus();
    expect(await present(due.id)).toMatchObject({ shouldShowBanner: true });
  });
});
