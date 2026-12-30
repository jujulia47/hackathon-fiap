import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';

import ChildLayout from '@/app/(child)/_layout';
import ChildHomeRoute from '@/app/(child)/home';
import ParentLayout from '@/app/(child)/parent/_layout';
import ParentAlertsRoute from '@/app/(child)/parent/alerts';
import ParentChildrenRoute from '@/app/(child)/parent/children';
import ParentConfirmationsRoute from '@/app/(child)/parent/confirmations';
import ParentLoginRoute from '@/app/(child)/parent-login';
import TaskRoute from '@/app/(child)/task/[id]';
import IndexRoute from '@/app/index';
import { setUpReminders } from '@/lib/reminders/notifications';
import { messages } from '@/messages/pt-BR';
import {
  FAKE_CHILD_CONTEXT,
  FAKE_GUARDIAN_CONTEXT,
  fakeConfirmation,
  fakeOccurrence,
  fakeOccurrenceDetail,
  fakeRepositories,
  type FakeOptions,
} from '@/testing/fake-repositories';
import { freezeClock } from '@/testing/freeze-clock';
import { notificationsMock } from '@/testing/notifications';
import { renderApp } from '@/testing/render-app';

const text = messages.parentsArea;
const login = messages.guardianLogin;
const guardian = messages.guardian;

const ROUTES = {
  index: IndexRoute,
  '(child)/_layout': ChildLayout,
  '(child)/home': ChildHomeRoute,
  '(child)/parent-login': ParentLoginRoute,
  '(child)/parent/_layout': ParentLayout,
  '(child)/parent/alerts': ParentAlertsRoute,
  '(child)/parent/confirmations': ParentConfirmationsRoute,
  '(child)/parent/children': ParentChildrenRoute,
  '(child)/task/[id]': TaskRoute,
};

const notifications = notificationsMock();

// Luísa's day: "Preparar a mochila" at 19h, ahead of the tests' 10h, so it has a reminder.
const BACKPACK = fakeOccurrence({
  id: 'backpack',
  scheduledAt: '2026-12-22T22:00:00Z',
  task: { title: 'Preparar a mochila', icon: 'backpack', category: 'school', stepCount: 3 },
});

/** Captures the AppState listeners, so a test sends the app to the background and back. */
function fakeAppState() {
  const listeners: ((state: AppStateStatus) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    listeners.push(listener as (state: AppStateStatus) => void);
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
  return (state: AppStateStatus) => act(() => listeners.forEach((listener) => listener(state)));
}

const tick = (ms: number) => act(() => jest.advanceTimersByTime(ms));

/** Luísa's own paired phone, on "Meu dia". */
async function openChildPhone(options: FakeOptions = {}) {
  const fakes = fakeRepositories({ userId: 'anonymous-1', context: FAKE_CHILD_CONTEXT, day: [BACKPACK], ...options });
  await renderApp(ROUTES, fakes.all, '/home');
  expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
  return fakes;
}

/** "Área dos pais" at the end of "Meu dia", then email and password. */
async function signInAsParent(email = 'ana@example.com', password = 'uma frase bem comprida') {
  await fireEvent.press(screen.getByRole('button', { name: text.open }));
  expect(await screen.findByRole('header', { name: text.title })).toBeOnTheScreen();
  expect(screen).toHavePathname('/parent-login');
  expect(screen.getByText(text.description('Luísa'))).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByTestId('guardian-login-email'), email);
  await fireEvent.changeText(screen.getByTestId('guardian-login-password'), password);
  await fireEvent.press(screen.getByRole('button', { name: login.submit }));
}

let announce: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibility>;

beforeEach(async () => {
  freezeClock();
  await AsyncStorage.clear();
  notifications.reset('granted');
  setUpReminders();
  jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('"Área dos pais" on the child\'s paired phone', () => {
  it('a quiet way in at the end of "Meu dia", only on the child\'s own phone', async () => {
    await openChildPhone();
    const open = screen.getByRole('button', { name: text.open });
    expect(open.props.accessibilityHint).toBe(text.openHint);
  });

  it('is not offered on a guardian\'s phone in "Usar como" (it has its own way out)', async () => {
    const fakes = fakeRepositories({ userId: 'guardian-user', context: FAKE_GUARDIAN_CONTEXT, childMode: 'child-1' });
    await renderApp(ROUTES, fakes.all, '/home');
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: text.open })).toBeNull();
  });

  it('the password opens the guardian\'s tabs on the guardian\'s own client; the child\'s session never changes', async () => {
    const fakes = await openChildPhone({ parents: { queue: [fakeConfirmation({ id: 'c-1' })] } });
    await signInAsParent();

    expect(await screen.findByRole('header', { name: guardian.alerts.title })).toBeOnTheScreen();
    expect(screen).toHavePathname('/parent/alerts');
    expect(fakes.parentsArea.signIn).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'uma frase bem comprida' });
    const [parent] = fakes.parentsSessions;
    // Everything the area reads comes from the guardian's client; nothing from the child's.
    expect(parent!.fakes.alerts.listOpenHelpRequests).toHaveBeenCalled();
    expect(parent!.fakes.occurrences.listAwaitingConfirmation).toHaveBeenCalled();
    expect(fakes.occurrences.listAwaitingConfirmation).not.toHaveBeenCalled();
    expect(fakes.alerts.listOpenHelpRequests).not.toHaveBeenCalled();
    // The child's session: not signed out, not signed in again, no "Usar como" kept.
    expect(fakes.session.signOut).not.toHaveBeenCalled();
    expect(fakes.session.signInWithPassword).not.toHaveBeenCalled();
    expect(fakes.childMode.set).not.toHaveBeenCalled();
    // The tabs say their counts, and the header the way back.
    expect(screen.getByText(guardian.hello('Ana'))).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: text.back('Luísa') })).toBeOnTheScreen();
    expect(await screen.findByRole('tab', { name: new RegExp(`^${guardian.tabs.confirmations}.*${guardian.tabCount(1)}`) })).toBeOnTheScreen();
  });

  it('"Filhos" lists the children without "Usar como": the phone is already the child\'s', async () => {
    const fakes = await openChildPhone();
    await signInAsParent();
    await screen.findByRole('header', { name: guardian.alerts.title });
    await fireEvent.press(screen.getByRole('tab', { name: guardian.tabs.children }));
    expect(await screen.findByRole('header', { name: guardian.children.title })).toBeOnTheScreen();
    expect(screen).toHavePathname('/parent/children');
    expect(await screen.findByText('Luísa Souza')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: guardian.children.useAs('Luísa') })).toBeNull();
    expect(screen.queryByText(guardian.children.useAsHint)).toBeNull();
    expect(fakes.parentsSessions[0]!.fakes.family.listMembers).toHaveBeenCalled();
  });

  it('an account of another family is signed out at once, with a clear sentence; the phone stays Luísa\'s', async () => {
    const otherFamily = { ...FAKE_GUARDIAN_CONTEXT, family: { ...FAKE_GUARDIAN_CONTEXT.family, id: 'family-2' } };
    const fakes = await openChildPhone({ parents: { context: otherFamily } });
    await signInAsParent();

    expect(await screen.findByText(text.otherFamily('Luísa'))).toBeOnTheScreen();
    expect(screen).toHavePathname('/parent-login');
    expect(fakes.parentsSessions[0]!.end).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('guardian-login-password').props.value).toBe('');
    expect(fakes.session.signOut).not.toHaveBeenCalled();
  });

  it('an account without a family, or a wrong password: the login says so, nothing opens', async () => {
    const fakes = await openChildPhone({ parents: { context: null } });
    await signInAsParent();
    expect(await screen.findByText(login.failures.no_family)).toBeOnTheScreen();
    expect(fakes.parentsSessions[0]!.end).toHaveBeenCalled();

    const wrong = fakeRepositories({ userId: 'anonymous-1', context: FAKE_CHILD_CONTEXT, parents: { signIn: 'invalid_credentials' } });
    await renderApp(ROUTES, wrong.all, '/home');
    await screen.findByTestId('my-day');
    await signInAsParent();
    expect(await screen.findByText(login.failures.invalid_credentials)).toBeOnTheScreen();
    expect(wrong.parentsSessions).toHaveLength(0);
    expect(screen).toHavePathname('/parent-login');
  });

  it('"Voltar para Luísa" asks for nothing: the guardian\'s session ends, its cache goes, "Meu dia" again', async () => {
    const fakes = await openChildPhone();
    await signInAsParent();
    await screen.findByRole('header', { name: guardian.alerts.title });

    await fireEvent.press(screen.getByRole('button', { name: text.back('Luísa') }));
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
    expect(screen).toHavePathname('/home');
    expect(fakes.parentsSessions[0]!.end).toHaveBeenCalledTimes(1);
    expect(fakes.session.signOut).not.toHaveBeenCalled();
    expect(announce).not.toHaveBeenCalled();

    // In again: a new session, and its screens read from scratch (nothing of the first one's cache).
    await signInAsParent();
    await screen.findByRole('header', { name: guardian.alerts.title });
    expect(fakes.parentsSessions).toHaveLength(2);
    expect(fakes.parentsSessions[1]!.fakes.alerts.listOpenHelpRequests).toHaveBeenCalled();
  });

  it('the back button leaves too, and ends the session the same way', async () => {
    const fakes = await openChildPhone();
    await signInAsParent();
    await screen.findByRole('header', { name: guardian.alerts.title });
    await act(() => router.back());
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
    expect(fakes.parentsSessions[0]!.end).toHaveBeenCalledTimes(1);
  });

  it('ends by itself after more than a minute in the background; a short trip away keeps it', async () => {
    const send = fakeAppState();
    const fakes = await openChildPhone();
    await signInAsParent();
    await screen.findByRole('header', { name: guardian.alerts.title });

    await send('background');
    await tick(30_000);
    await send('active');
    expect(screen).toHavePathname('/parent/alerts');
    expect(fakes.parentsSessions[0]!.end).not.toHaveBeenCalled();

    await send('background');
    await tick(61_000);
    await send('active');
    // The way back to "Meu dia" is the stack's own transition.
    await tick(1_000);
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
    expect(fakes.parentsSessions[0]!.end).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith(text.ended.background);
  });

  it('ends by itself after 10 minutes without a touch; a touch starts the count again', async () => {
    const fakes = await openChildPhone();
    await signInAsParent();
    await screen.findByRole('header', { name: guardian.alerts.title });

    await tick(9 * 60_000);
    await fireEvent(screen.getByTestId('parents-area'), 'touchStart');
    await tick(9 * 60_000);
    expect(screen).toHavePathname('/parent/alerts');
    expect(fakes.parentsSessions[0]!.end).not.toHaveBeenCalled();

    await tick(90_000);
    await tick(1_000);
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
    expect(fakes.parentsSessions[0]!.end).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith(text.ended.idle(10));
  });

  it('the child\'s reminders stay as they were, in and out of the parents\' area', async () => {
    await openChildPhone();
    await act(async () => {
      await jest.runOnlyPendingTimersAsync();
    });
    const before = notifications.scheduled().map((request) => request.identifier);
    expect(before.length).toBeGreaterThan(0);
    const { cancelScheduledNotificationAsync } = jest.requireMock('expo-notifications') as {
      cancelScheduledNotificationAsync: jest.Mock;
    };
    cancelScheduledNotificationAsync.mockClear();

    await signInAsParent();
    await screen.findByRole('header', { name: guardian.alerts.title });
    await fireEvent.press(screen.getByRole('button', { name: text.back('Luísa') }));
    await screen.findByTestId('my-day');

    expect(notifications.scheduled().map((request) => request.identifier)).toEqual(before);
    expect(cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });

  it('switching tabs inside the area keeps the session', async () => {
    const fakes = await openChildPhone();
    await signInAsParent();
    await screen.findByRole('header', { name: guardian.alerts.title });
    await fireEvent.press(screen.getByRole('tab', { name: guardian.tabs.confirmations }));
    expect(screen).toHavePathname('/parent/confirmations');
    await fireEvent.press(screen.getByRole('tab', { name: guardian.tabs.children }));
    expect(await screen.findByRole('header', { name: guardian.children.title })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('tab', { name: guardian.tabs.alerts }));
    expect(await screen.findByRole('header', { name: guardian.alerts.title })).toBeOnTheScreen();
    expect(fakes.parentsSessions[0]!.end).not.toHaveBeenCalled();
  });

  it('a reminder tapped with the area open ends the session; the task sits on "Meu dia", and back is "Meu dia"', async () => {
    const fakes = await openChildPhone({ details: [fakeOccurrenceDetail({ id: 'backpack' })] });
    await signInAsParent();
    await screen.findByRole('header', { name: guardian.alerts.title });

    await act(async () => notifications.tap('/task/backpack'));
    expect(await screen.findByRole('button', { name: messages.task.back })).toBeOnTheScreen();
    expect(screen).toHavePathname('/task/backpack');
    expect(fakes.parentsSessions[0]!.end).toHaveBeenCalledTimes(1);
    expect(fakes.session.signOut).not.toHaveBeenCalled();

    await act(() => router.back());
    await tick(1_000);
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
    expect(screen).toHavePathname('/home');
    expect(router.canGoBack()).toBe(false);
  });

  it('any route change out of the area ends the session; back never opens the area again', async () => {
    const fakes = await openChildPhone({ details: [fakeOccurrenceDetail({ id: 'backpack' })] });
    await signInAsParent();
    await screen.findByRole('header', { name: guardian.alerts.title });

    // Pushed over the area (not a reminder: the area stays under it in the stack).
    await act(() => router.push('/task/backpack'));
    expect(await screen.findByRole('button', { name: messages.task.back })).toBeOnTheScreen();
    expect(fakes.parentsSessions[0]!.end).toHaveBeenCalledTimes(1);

    await act(() => router.back());
    await tick(1_000);
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
    expect(screen).toHavePathname('/home');
    expect(screen.queryByTestId('parents-area')).toBeNull();
    expect(fakes.parentsSessions[0]!.end).toHaveBeenCalledTimes(1);
  });

  it('a sign-in that finishes after the navigation left the login opens nothing', async () => {
    let finish: () => void = () => {};
    const held = new Promise<void>((resolve) => (finish = resolve));
    const fakes = await openChildPhone({ details: [fakeOccurrenceDetail({ id: 'backpack' })] });
    const signIn = fakes.parentsArea.signIn.getMockImplementation()!;
    // The password is still being checked when the reminder is tapped.
    fakes.parentsArea.signIn.mockImplementationOnce(async (input) => {
      await held;
      return signIn(input);
    });
    await signInAsParent();
    await act(async () => notifications.tap('/task/backpack'));
    expect(await screen.findByRole('button', { name: messages.task.back })).toBeOnTheScreen();

    await act(async () => finish());
    expect(screen).toHavePathname('/task/backpack');
    expect(fakes.parentsSessions[0]!.end).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('parents-area')).toBeNull();
  });

  it('an address of the area without a session (the app restarted) goes back to "Meu dia"', async () => {
    const fakes = fakeRepositories({ userId: 'anonymous-1', context: FAKE_CHILD_CONTEXT });
    await renderApp(ROUTES, fakes.all, '/parent/alerts');
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
    expect(screen).toHavePathname('/home');
    expect(fakes.parentsArea.signIn).not.toHaveBeenCalled();
  });
});
