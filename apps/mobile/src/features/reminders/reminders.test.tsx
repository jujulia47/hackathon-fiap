import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import ChildLayout from '@/app/(child)/_layout';
import ChildHomeRoute from '@/app/(child)/home';
import TaskRoute from '@/app/(child)/task/[id]';
import { clearFocus, isFocusActive } from '@/lib/reminders/focus-state';
import { REMINDER_CHANNEL_ID, setUpReminders } from '@/lib/reminders/notifications';
import { messages } from '@/messages/pt-BR';
import { fakeOccurrence, fakeOccurrenceDetail, fakeRepositories, type FakeOptions } from '@/testing/fake-repositories';
import { freezeClock } from '@/testing/freeze-clock';
import { notificationsMock } from '@/testing/notifications';
import { renderApp } from '@/testing/render-app';

jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

const text = messages.reminders;
const ROUTES = {
  '(child)/_layout': ChildLayout,
  '(child)/home': ChildHomeRoute,
  '(child)/task/[id]': TaskRoute,
};
const notifications = notificationsMock();

// Luísa's day, 22/12 in São Paulo; the clock of the tests is 10h there.
const BED = fakeOccurrence({ id: 'bed', scheduledAt: '2026-12-22T10:00:00Z' }); // 7h: past
const BACKPACK = fakeOccurrence({
  id: 'backpack',
  scheduledAt: '2026-12-22T22:00:00Z', // 19h
  task: { title: 'Preparar a mochila', icon: 'backpack', category: 'school', stepCount: 3 },
});
const READING = fakeOccurrence({
  id: 'reading',
  status: 'paused',
  pausedAt: '2026-12-22T12:50:00Z', // 9h50: the reminder at 10h20
  task: { title: 'Ler um capítulo', icon: 'book', category: 'school', stepCount: 0 },
});
const DISHES = fakeOccurrence({ id: 'dishes', status: 'done', scheduledAt: '2026-12-22T20:00:00Z' });

async function open(path: string, options: FakeOptions = {}) {
  const fakes = fakeRepositories({ userId: 'anonymous-1', ...options });
  await renderApp(ROUTES, fakes.all, path);
  return fakes;
}

const ids = () => notifications.scheduled().map((request) => request.identifier);
const dateOf = (id: string) => {
  const trigger = notifications.state.scheduled.get(id)?.trigger as { date?: Date } | undefined;
  return trigger?.date?.toISOString();
};

beforeEach(async () => {
  freezeClock();
  await AsyncStorage.clear();
  notifications.reset('granted');
  clearFocus();
  setUpReminders();
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('the permission, at the right moment', () => {
  it('the first time "Meu dia" has a task with a time ahead: the sheet says why; "Ativar avisos" asks and schedules', async () => {
    notifications.reset('undetermined', 'granted');
    await open('/home', { day: [BED, BACKPACK] });

    const sheet = await screen.findByTestId('reminders-intro');
    expect(within(sheet).getByRole('header', { name: text.intro.title })).toBeOnTheScreen();
    expect(within(sheet).getByText(text.intro.body)).toBeOnTheScreen();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();

    await fireEvent.press(within(sheet).getByRole('button', { name: text.intro.allow }));
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();
    await waitFor(() => expect(ids()).toEqual(['reminder:occurrence:backpack:due']));
    expect(screen.queryByTestId('reminders-intro')).toBeNull();
    expect(screen.queryByTestId('reminders-off')).toBeNull();

    // The first name and the task, nothing more; the app's channel, at 19h.
    const request = notifications.state.scheduled.get('reminder:occurrence:backpack:due')!;
    expect(request.content).toMatchObject({ title: 'Agora: Preparar a mochila', body: text.due.body('Luísa') });
    expect(JSON.stringify(request.content)).not.toContain('Souza');
    expect(request.trigger).toMatchObject({ type: 'date', channelId: REMINDER_CHANNEL_ID });
    expect(dateOf('reminder:occurrence:backpack:due')).toBe('2026-12-22T22:00:00.000Z');
  });

  it('nothing ahead (only the past bed): no sheet, nothing asked', async () => {
    notifications.reset('undetermined');
    await open('/home', { day: [BED] });
    await screen.findByTestId('now-card');
    await act(async () => {});
    expect(screen.queryByTestId('reminders-intro')).toBeNull();
    expect(screen.queryByTestId('reminders-off')).toBeNull();
  });

  it('"Agora não": nothing asked, nothing breaks; the sheet does not come back, a small row offers to turn them on', async () => {
    notifications.reset('undetermined');
    await open('/home', { day: [BACKPACK] });
    await fireEvent.press(within(await screen.findByTestId('reminders-intro')).getByRole('button', { name: text.intro.later }));

    expect(screen.queryByTestId('reminders-intro')).toBeNull();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(ids()).toEqual([]);
    const row = screen.getByTestId('reminders-off');
    expect(within(row).getByText(text.off.notAsked)).toBeOnTheScreen();
    expect(await AsyncStorage.getItem('reminders-intro:dismissed')).toBe('1');

    // The row asks, and the reminders come.
    await fireEvent.press(within(row).getByRole('button', { name: text.off.allow }));
    await waitFor(() => expect(ids()).toEqual(['reminder:occurrence:backpack:due']));
    expect(screen.queryByTestId('reminders-off')).toBeNull();
  });

  it('turned off and the system no longer asks: the row opens the phone\'s settings', async () => {
    notifications.reset('denied');
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await open('/home', { day: [BACKPACK] });
    const row = await screen.findByTestId('reminders-off');
    expect(within(row).getByText(text.off.denied)).toBeOnTheScreen();
    expect(screen.queryByTestId('reminders-intro')).toBeNull();
    await fireEvent.press(within(row).getByRole('button', { name: text.off.openSettings }));
    expect(openSettings).toHaveBeenCalled();
    expect(ids()).toEqual([]);
  });
});

describe('scheduling', () => {
  it('one per task to do ahead, the paused one 30 min after the pause, none for the past or the done; stale ones canceled, others kept', async () => {
    notifications.state.scheduled.set('reminder:occurrence:gone:due', { identifier: 'reminder:occurrence:gone:due', content: { data: { signature: 'x' } }, trigger: null });
    notifications.state.scheduled.set('dev-test-reminder', { identifier: 'dev-test-reminder', content: {}, trigger: null });
    await open('/home', { day: [BED, BACKPACK, READING, DISHES] });

    await waitFor(() =>
      expect(ids()).toEqual(['dev-test-reminder', 'reminder:occurrence:backpack:due', 'reminder:occurrence:reading:paused']),
    );
    expect(dateOf('reminder:occurrence:reading:paused')).toBe('2026-12-22T13:20:00.000Z');
    expect(notifications.state.scheduled.get('reminder:occurrence:reading:paused')!.content).toMatchObject({
      title: text.paused.title('Ler um capítulo'),
      body: 'Quer retomar ou adiar?',
      data: { path: '/task/reading' },
    });
  });

  it('postponed: the reminder moves to the new time, under the same id (never two)', async () => {
    await open('/home', { day: [BED, BACKPACK] });
    await waitFor(() => expect(ids()).toEqual(['reminder:occurrence:backpack:due']));

    await fireEvent.press(await screen.findByRole('button', { name: messages.postpone.action }));
    await fireEvent.press(screen.getByRole('button', { name: messages.postpone.option(messages.postpone.suggestions.in_15, '10h15') }));

    await waitFor(() => expect(ids()).toEqual(['reminder:occurrence:backpack:due', 'reminder:occurrence:bed:due']));
    expect(dateOf('reminder:occurrence:bed:due')).toBe('2026-12-22T13:15:00.000Z');
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  });

  it('without the permission, nothing is scheduled', async () => {
    notifications.reset('denied');
    await open('/home', { day: [BACKPACK] });
    await screen.findByTestId('reminders-off');
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

describe('a tap on a reminder', () => {
  it('while the app runs: opens the task', async () => {
    await open('/home', { day: [BACKPACK], details: [fakeOccurrenceDetail({ id: 'backpack' })] });
    await screen.findByTestId('my-day');
    await act(async () => notifications.tap('/task/backpack'));
    expect(await screen.findByRole('button', { name: messages.task.back })).toBeOnTheScreen();
    expect(screen).toHavePathname('/task/backpack');
  });

  it('when the tap opened the app: the task, once', async () => {
    notifications.openedFrom('/task/backpack');
    await open('/home', { day: [BACKPACK], details: [fakeOccurrenceDetail({ id: 'backpack' })] });
    await waitFor(() => expect(screen).toHavePathname('/task/backpack'));
    expect(Notifications.getLastNotificationResponse()).toBeNull();
  });
});

describe('focus mode', () => {
  it('while on, the app\'s reminders do not show; the one that fell inside comes again right after it ends', async () => {
    const soon = fakeOccurrence({ id: 'soon', scheduledAt: '2026-12-22T13:10:00Z' }); // 10h10
    await open('/task/occ-1', { day: [soon], details: [fakeOccurrenceDetail({ status: 'in_progress' })] });
    await waitFor(() => expect(ids()).toEqual(['reminder:occurrence:soon:due']));
    expect(await notifications.present()).toMatchObject({ shouldShowBanner: true, shouldPlaySound: true });

    await fireEvent.press(await screen.findByRole('button', { name: messages.task.focus }));
    expect(isFocusActive()).toBe(true);
    expect(await notifications.present()).toMatchObject({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false });

    // 10h20: the 10h10 reminder fell inside the focus mode.
    jest.setSystemTime(new Date('2026-12-22T13:20:00Z'));
    await fireEvent.press(screen.getByRole('button', { name: messages.task.stop }));
    expect(isFocusActive()).toBe(false);
    expect(await notifications.present()).toMatchObject({ shouldShowBanner: true });
    await waitFor(() => expect(dateOf('reminder:occurrence:soon:due')).toBe('2026-12-22T13:20:05.000Z'));
  });
});
