import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { AccessibilityInfo, BackHandler } from 'react-native';

import ChildLayout from '@/app/(child)/_layout';
import ChildModeExitRoute from '@/app/(child)/child-mode-exit';
import ChildHomeRoute from '@/app/(child)/home';
import TaskRoute from '@/app/(child)/task/[id]';
import WelcomeRoute from '@/app/(entry)/welcome';
import GuardianLayout from '@/app/(guardian)/_layout';
import AlertsRoute from '@/app/(guardian)/alerts';
import ChildrenRoute from '@/app/(guardian)/children';
import IndexRoute from '@/app/index';
import { messages } from '@/messages/pt-BR';
import { FAKE_GUARDIAN_CONTEXT, fakeOccurrence, fakeOccurrenceDetail, fakeRepositories, type FakeOptions } from '@/testing/fake-repositories';
import { freezeClock } from '@/testing/freeze-clock';
import { renderApp } from '@/testing/render-app';

// The phone's biometrics: registered or not, and what the system's prompt answers.
const mockBiometrics = { hardware: true, enrolled: true, confirms: true };
jest.mock('@/lib/auth/biometrics', () => ({
  biometricsState: jest.fn(() => Promise.resolve({ hardware: mockBiometrics.hardware, enrolled: mockBiometrics.enrolled })),
  confirmWithBiometrics: jest.fn(() => Promise.resolve(mockBiometrics.confirms)),
}));

const text = messages.childMode;

const ROUTES = {
  index: IndexRoute,
  '(entry)/welcome': WelcomeRoute,
  '(guardian)/_layout': GuardianLayout,
  '(guardian)/alerts': AlertsRoute,
  '(guardian)/children': ChildrenRoute,
  '(child)/_layout': ChildLayout,
  '(child)/home': ChildHomeRoute,
  '(child)/task/[id]': TaskRoute,
  '(child)/child-mode-exit': ChildModeExitRoute,
};

/** Ana's phone, left in "Usar como Luísa" when the app closed. */
async function openInChildMode(options: FakeOptions = {}) {
  const fakes = fakeRepositories({ userId: 'guardian-user', context: FAKE_GUARDIAN_CONTEXT, childMode: 'child-1', ...options });
  await renderApp(ROUTES, fakes.all);
  expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
  return fakes;
}

const openExit = async () => {
  await fireEvent.press(screen.getByRole('button', { name: text.exitButton }));
  expect(await screen.findByRole('header', { name: text.exitTitle })).toBeOnTheScreen();
  expect(screen).toHavePathname('/child-mode-exit');
};

let focus: jest.SpiedFunction<typeof AccessibilityInfo.sendAccessibilityEvent>;

beforeEach(() => {
  freezeClock();
  Object.assign(mockBiometrics, { hardware: true, enrolled: true, confirms: true });
  focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('"Usar como Luísa" on Ana\'s phone', () => {
  it('opens again in the child mode after the app closed: her "Meu dia", her name, the way out', async () => {
    const fakes = await openInChildMode({ day: [fakeOccurrence({ id: 'occ-1' })] });
    expect(screen).toHavePathname('/home');
    expect(screen.getByText('Bom dia, Luísa!')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: text.exitButton })).toBeOnTheScreen();
    expect(fakes.family.listMembers).toHaveBeenCalled();
    // Not the child's phone: no last_seen_at for her device, no reminders' permission asked here.
    expect(fakes.devices.touchDevice).not.toHaveBeenCalled();
    expect(screen.queryByText(messages.reminders.intro.title)).toBeNull();
  });

  it("a child's own phone has no way out of a mode it is not in", async () => {
    const fakes = fakeRepositories({ userId: 'anonymous-1' });
    await renderApp(ROUTES, fakes.all, '/home');
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: text.exitButton })).toBeNull();
    expect(fakes.devices.touchDevice).toHaveBeenCalled();
  });

  it('a child no longer in the family: back to the guardian area, the mode forgotten', async () => {
    const fakes = fakeRepositories({ userId: 'guardian-user', context: FAKE_GUARDIAN_CONTEXT, childMode: 'gone' });
    await renderApp(ROUTES, fakes.all);
    expect(await screen.findByRole('header', { name: messages.guardian.alerts.title })).toBeOnTheScreen();
    expect(fakes.childMode.set).toHaveBeenCalledWith(null);
  });

  it('the Android back button does not leave: on "Meu dia" it does nothing; inside, it goes back as usual', async () => {
    // As Android does: the newest handler first, until one takes the press.
    type Handler = Parameters<typeof BackHandler.addEventListener>[1];
    const handlers: Handler[] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      handlers.push(handler);
      return { remove: () => void handlers.splice(handlers.indexOf(handler), 1) };
    });
    const pressBack = () => act(async () => void [...handlers].reverse().some((handler) => handler({} as never)));

    const fakes = await openInChildMode({ day: [fakeOccurrence({ id: 'occ-1' })], details: [fakeOccurrenceDetail({ id: 'occ-1' })] });
    await pressBack();
    expect(screen).toHavePathname('/home');
    expect(screen.getByTestId('my-day')).toBeOnTheScreen();

    // She starts a task (as herself: the same repository call, act_as_child in the database);
    // inside the area the back button goes back to "Meu dia", and there it stops again.
    await fireEvent.press(await screen.findByRole('button', { name: messages.myDay.nowAction.todo }));
    expect(fakes.occurrences.startOccurrence).toHaveBeenCalledWith('occ-1');
    await screen.findByTestId('task-screen');
    expect(screen).toHavePathname('/task/occ-1');
    await pressBack();
    expect(screen).toHavePathname('/home');
    await pressBack();
    expect(screen).toHavePathname('/home');
    expect(screen.getByRole('button', { name: text.exitButton })).toBeOnTheScreen();
  });
});

describe('leaving the child mode', () => {
  it('with the biometrics: back to the guardian area, the mode forgotten', async () => {
    const fakes = await openInChildMode();
    await openExit();
    expect(screen.getByText(text.exitDescription('Ana'))).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole('button', { name: text.biometrics }));
    expect(await screen.findByRole('header', { name: messages.guardian.alerts.title })).toBeOnTheScreen();
    expect(screen).toHavePathname('/alerts');
    expect(fakes.childMode.set).toHaveBeenLastCalledWith(null);
    expect(fakes.session.checkPassword).not.toHaveBeenCalled();
  });

  it('the biometrics did not confirm: stays, and says to try again or use the password', async () => {
    const fakes = await openInChildMode();
    mockBiometrics.confirms = false;
    await openExit();
    await fireEvent.press(await screen.findByRole('button', { name: text.biometrics }));
    expect(await screen.findByText(text.biometricsFailed)).toBeOnTheScreen();
    expect(focus).toHaveBeenCalled();
    expect(screen).toHavePathname('/child-mode-exit');
    expect(fakes.childMode.set).not.toHaveBeenCalledWith(null);
  });

  it('without registered biometrics: only the password; a wrong one stays, the right one leaves', async () => {
    mockBiometrics.enrolled = false;
    const fakes = await openInChildMode({ passwordCheck: 'invalid_credentials' });
    await openExit();
    expect(await screen.findByText(text.exitDescriptionPassword('Ana'))).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: text.biometrics })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: text.submit }));
    expect(screen.getByText(text.failures.password_required)).toBeOnTheScreen();
    expect(fakes.session.checkPassword).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('child-mode-password'), 'chute');
    await fireEvent.press(screen.getByRole('button', { name: text.submit }));
    expect(await screen.findByText(text.failures.invalid_credentials)).toBeOnTheScreen();
    expect(screen).toHavePathname('/child-mode-exit');
    expect(screen.getByTestId('child-mode-password').props.value).toBe('');

    fakes.session.checkPassword.mockResolvedValueOnce(null);
    await fireEvent.changeText(screen.getByTestId('child-mode-password'), 'senha da Ana');
    await fireEvent.press(screen.getByRole('button', { name: text.submit }));
    expect(await screen.findByRole('header', { name: messages.guardian.alerts.title })).toBeOnTheScreen();
    expect(fakes.session.checkPassword).toHaveBeenLastCalledWith('senha da Ana');
    expect(fakes.childMode.set).toHaveBeenLastCalledWith(null);
  });

  it('too many attempts: the login\'s message', async () => {
    mockBiometrics.hardware = false;
    await openInChildMode({ passwordCheck: 'rate_limited' });
    await openExit();
    await fireEvent.changeText(screen.getByTestId('child-mode-password'), 'chute');
    await fireEvent.press(screen.getByRole('button', { name: text.submit }));
    expect(await screen.findByText(text.failures.rate_limited)).toBeOnTheScreen();
  });

  it('"Continuar no modo criança" goes back to her day', async () => {
    await openInChildMode();
    await openExit();
    await fireEvent.press(screen.getByRole('button', { name: text.stay }));
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
    expect(screen).toHavePathname('/home');
  });
});
