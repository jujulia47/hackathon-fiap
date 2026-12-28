import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { infrastructureError } from '@hackathon/core';
import { fireEvent, screen } from 'expo-router/testing-library';

import ChildLayout from '@/app/(child)/_layout';
import ChildHomeRoute from '@/app/(child)/home';
import DisconnectedRoute from '@/app/(entry)/disconnected';
import PairRoute from '@/app/(entry)/pair';
import WelcomeRoute from '@/app/(entry)/welcome';
import StartRoute from '@/app/index';
import { messages } from '@/messages/pt-BR';
import { FAKE_CHILD_CONTEXT, fakeRepositories } from '@/testing/fake-repositories';
import { renderApp } from '@/testing/render-app';

const ROUTES = {
  index: StartRoute,
  '(entry)/welcome': WelcomeRoute,
  '(entry)/disconnected': DisconnectedRoute,
  '(entry)/pair': PairRoute,
  '(child)/_layout': ChildLayout,
  '(child)/home': ChildHomeRoute,
};

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('opening the app', () => {
  it("with the child's session: the child's area, and the phone says it is in use", async () => {
    const fakes = fakeRepositories({ userId: 'anonymous-1' });
    await renderApp(ROUTES, fakes.all);
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
    expect(screen).toHavePathname('/home');
    expect(fakes.devices.touchDevice).toHaveBeenCalled();
    expect(fakes.session.signOut).not.toHaveBeenCalled();
  });

  it('with a session but no profile (disconnected): the notice, with the session erased', async () => {
    const fakes = fakeRepositories({ userId: 'anonymous-1', context: null });
    await renderApp(ROUTES, fakes.all);
    expect(await screen.findByText(messages.disconnected.title)).toBeOnTheScreen();
    expect(screen.getByText(messages.disconnected.description)).toBeOnTheScreen();
    expect(screen).toHavePathname('/disconnected');
    expect(fakes.session.signOut).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: messages.disconnected.haveCode }));
    expect(await screen.findByText(messages.pair.title)).toBeOnTheScreen();
  });

  it('without a session: the welcome asks who uses the phone; "Sou criança" opens the code', async () => {
    const fakes = fakeRepositories({ userId: null });
    await renderApp(ROUTES, fakes.all);
    expect(await screen.findByText(messages.welcome.title)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: messages.welcome.who })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: messages.welcome.guardian })).toBeOnTheScreen();
    expect(screen).toHavePathname('/welcome');
    expect(fakes.family.getMyContext).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: messages.welcome.child }));
    expect(await screen.findByText(messages.pair.title)).toBeOnTheScreen();
    expect(screen).toHavePathname('/pair');
  });

  it('offline with a saved session: an error with "try again", never the welcome', async () => {
    const fakes = fakeRepositories({ userId: infrastructureError('offline') });
    await renderApp(ROUTES, fakes.all);
    expect(await screen.findByText(messages.start.error)).toBeOnTheScreen();
    expect(fakes.session.signOut).not.toHaveBeenCalled();

    fakes.session.userId.mockResolvedValue({ ok: true, value: 'anonymous-1' });
    await fireEvent.press(screen.getByRole('button', { name: messages.ui.retry }));
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
  });

  it('a phone that lost access while in use goes to the notice', async () => {
    const fakes = fakeRepositories({ userId: 'anonymous-1' });
    fakes.devices.touchDevice.mockResolvedValue({ ok: false, error: { kind: 'rule', code: 'not_found' } });
    fakes.family.getMyContext
      .mockResolvedValueOnce({ ok: true, value: FAKE_CHILD_CONTEXT })
      .mockResolvedValue({ ok: true, value: null });
    await renderApp(ROUTES, fakes.all);
    expect(await screen.findByText(messages.disconnected.title)).toBeOnTheScreen();
    expect(fakes.session.signOut).toHaveBeenCalled();
  });
});
