import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { pairingLink, ruleError } from '@hackathon/core';
// expo-router's own conversion of an incoming link into a route (what Linking delivers on the phone).
import { extractExpoPathFromURL } from 'expo-router/build/fork/extractPathFromURL';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { AccessibilityInfo, Linking } from 'react-native';

import ChildLayout from '@/app/(child)/_layout';
import ChildHomeRoute from '@/app/(child)/home';
import PairRoute from '@/app/(entry)/pair';
import { messages } from '@/messages/pt-BR';
import { fakeRepositories } from '@/testing/fake-repositories';
import { renderApp } from '@/testing/render-app';

type Permission = { granted: boolean; status: 'granted' | 'denied' | 'undetermined'; canAskAgain: boolean };

// The camera: its permission, and the handler the screen gave to the preview (to "show" it a QR).
const mockCamera: {
  permission: Permission;
  request: jest.Mock;
  onScanned?: (result: { data: string; type: string }) => void;
} = { permission: { granted: true, status: 'granted', canAskAgain: true }, request: jest.fn() };

jest.mock('expo-camera', () => ({
  useCameraPermissions: () => [mockCamera.permission, mockCamera.request],
  CameraView: (props: { onBarcodeScanned?: (result: { data: string; type: string }) => void }) => {
    mockCamera.onScanned = props.onBarcodeScanned;
    return null;
  },
}));

const text = messages.pair;
const ROUTES = { '(entry)/pair': PairRoute, '(child)/_layout': ChildLayout, '(child)/home': ChildHomeRoute };

const codeInput = () => screen.getByTestId('pair-code');
const connect = () => fireEvent.press(screen.getByRole('button', { name: text.submit }));

let focus: jest.SpiedFunction<typeof AccessibilityInfo.sendAccessibilityEvent>;

beforeEach(() => {
  mockCamera.permission = { granted: true, status: 'granted', canAskAgain: true };
  mockCamera.request = jest.fn();
  mockCamera.onScanned = undefined;
  focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('/pair', () => {
  it('types the code and connects: a new anonymous user, then pair_device; the child area opens', async () => {
    // No session when connecting; afterwards, the new anonymous user's.
    const fakes = fakeRepositories({ userId: 'anonymous-1' });
    fakes.session.userId.mockResolvedValueOnce({ ok: true, value: null });
    await renderApp(ROUTES, fakes.all, '/pair');
    await fireEvent.changeText(codeInput(), '123456');
    await connect();
    expect(await screen.findByText(messages.child.greeting('Luísa Souza'))).toBeOnTheScreen();
    expect(fakes.session.signInAnonymously).toHaveBeenCalledTimes(1);
    expect(fakes.devices.pairDevice).toHaveBeenCalledWith({ code: '123456', platform: 'ios' });
    expect(screen).toHavePathname('/home');
  });

  it('keeps the session the phone already has (no new anonymous user)', async () => {
    const fakes = fakeRepositories({ userId: 'anonymous-1' });
    await renderApp(ROUTES, fakes.all, '/pair');
    await fireEvent.changeText(codeInput(), '654321');
    await connect();
    expect(await screen.findByText(messages.child.greeting('Luísa Souza'))).toBeOnTheScreen();
    expect(fakes.session.signInAnonymously).not.toHaveBeenCalled();
  });

  it('a pasted code with a space or a dash becomes the 6 digits', async () => {
    const fakes = fakeRepositories({ userId: 'anonymous-1' });
    await renderApp(ROUTES, fakes.all, '/pair');
    await fireEvent.changeText(codeInput(), ' 123-456 ');
    expect(codeInput().props.value).toBe('123456');
    await connect();
    expect(fakes.devices.pairDevice).toHaveBeenCalledWith({ code: '123456', platform: 'ios' });
  });

  it('the link hackathonfiap://pair?code=… opens the screen with the code filled', async () => {
    // On the phone, expo-router turns the link into this path (the host is the first segment)...
    expect(extractExpoPathFromURL([], pairingLink('123 456'))).toBe('pair?code=123456');
    // ...and the router opens it.
    const fakes = fakeRepositories();
    await renderApp(ROUTES, fakes.all, '/pair?code=123456');
    expect(screen).toHavePathname('/pair');
    expect(codeInput().props.value).toBe('123456');
    expect(fakes.devices.pairDevice).not.toHaveBeenCalled();
  });

  it('a link with a code of the wrong shape opens the screen empty', async () => {
    await renderApp(ROUTES, fakeRepositories().all, '/pair?code=12ab');
    expect(codeInput().props.value).toBe('');
  });

  it('an incomplete code is not sent', async () => {
    const fakes = fakeRepositories();
    await renderApp(ROUTES, fakes.all, '/pair');
    await fireEvent.changeText(codeInput(), '123');
    await connect();
    expect(screen.getByText(text.incomplete(6))).toBeOnTheScreen();
    expect(fakes.devices.pairDevice).not.toHaveBeenCalled();
  });

  it('a wrong code: the message in the banner, which takes the screen reader focus, again on each try', async () => {
    const fakes = fakeRepositories({ userId: 'anonymous-1', pair: ruleError('invalid_code') });
    await renderApp(ROUTES, fakes.all, '/pair');
    await fireEvent.changeText(codeInput(), '000000');
    await connect();
    expect(await screen.findByText(messages.errors.rule.invalid_code)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toBeOnTheScreen();
    expect(focus).toHaveBeenLastCalledWith(expect.anything(), 'focus');
    const afterFirst = focus.mock.calls.length;
    expect(afterFirst).toBeGreaterThan(0);
    await connect();
    expect(focus.mock.calls.length).toBeGreaterThan(afterFirst);
    expect(screen).toHavePathname('/pair');
  });

  it('too many attempts: the message with the minutes to wait', async () => {
    const retryAfter = new Date(Date.now() + 4.5 * 60_000).toISOString();
    const fakes = fakeRepositories({ userId: 'anonymous-1', pair: ruleError('too_many_attempts', { retryAfter }) });
    await renderApp(ROUTES, fakes.all, '/pair');
    await fireEvent.changeText(codeInput(), '000000');
    await connect();
    expect(
      await screen.findByText(`${messages.errors.rule.too_many_attempts} ${messages.errors.retryIn(5)}`),
    ).toBeOnTheScreen();
  });

  it('a phone that is already a child’s says so', async () => {
    const fakes = fakeRepositories({ userId: 'anonymous-1', pair: ruleError('invalid_transition') });
    await renderApp(ROUTES, fakes.all, '/pair');
    await fireEvent.changeText(codeInput(), '123456');
    await connect();
    expect(await screen.findByText(text.alreadyPaired)).toBeOnTheScreen();
  });
});

describe('/pair: the QR code', () => {
  const openCamera = () => fireEvent.press(screen.getByRole('button', { name: text.readQr }));

  it('explains the camera before the system asks', async () => {
    mockCamera.permission = { granted: false, status: 'undetermined', canAskAgain: true };
    await renderApp(ROUTES, fakeRepositories().all, '/pair');
    await openCamera();
    expect(screen.getByText(text.cameraWhy)).toBeOnTheScreen();
    expect(mockCamera.request).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: text.cameraAllow }));
    expect(mockCamera.request).toHaveBeenCalledTimes(1);
  });

  it('denied: typing stays, with how to allow the camera in the settings', async () => {
    mockCamera.permission = { granted: false, status: 'denied', canAskAgain: false };
    const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await renderApp(ROUTES, fakeRepositories().all, '/pair');
    await openCamera();
    expect(screen.getByText(text.cameraDenied)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: text.openSettings }));
    expect(settings).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: text.typeInstead }));
    expect(codeInput()).toBeOnTheScreen();
  });

  it('the right link: the code is read and sent', async () => {
    const fakes = fakeRepositories({ userId: 'anonymous-1' });
    await renderApp(ROUTES, fakes.all, '/pair');
    await openCamera();
    await act(async () => mockCamera.onScanned?.({ data: pairingLink('246810'), type: 'qr' }));
    expect(await screen.findByText(messages.child.greeting('Luísa Souza'))).toBeOnTheScreen();
    expect(fakes.devices.pairDevice).toHaveBeenCalledWith({ code: '246810', platform: 'ios' });
  });

  it('a link of another app or plain text: a notice, the camera stays, nothing is sent', async () => {
    const fakes = fakeRepositories({ userId: 'anonymous-1' });
    await renderApp(ROUTES, fakes.all, '/pair');
    await openCamera();
    await act(async () => mockCamera.onScanned?.({ data: 'otherapp://pair?code=123456', type: 'qr' }));
    expect(screen.getByText(text.notOurQr)).toBeOnTheScreen();
    await act(async () => mockCamera.onScanned?.({ data: 'bom dia', type: 'qr' }));
    expect(screen.getByText(text.notOurQr)).toBeOnTheScreen();
    expect(fakes.devices.pairDevice).not.toHaveBeenCalled();
    expect(mockCamera.onScanned).toBeDefined();
  });
});
