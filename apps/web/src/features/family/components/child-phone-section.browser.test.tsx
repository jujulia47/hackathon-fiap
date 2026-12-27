import { ok, type PairingStatus } from '@hackathon/core';
import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { PAIRING_POLL_MS } from '@/features/family/hooks/use-pairing-code';
import { api, makeStore, StoreProvider, type AppStore } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import {
  FAKE_CHILD,
  FAKE_CONTEXT,
  FAKE_PAIRING_CODE,
  FakeFamilyLive,
  fakeDevice,
  fakeRepositories,
  type FakeOptions,
} from '@/testing/fake-repositories';
import { ChildPhoneSection } from './child-phone-section';

const text = messages.children.phone;
const dialogText = messages.pairingDialog;
const TIME_ZONE = 'America/Sao_Paulo';

let store: AppStore;
let repositories: ReturnType<typeof fakeRepositories>;

function renderSection(options: FakeOptions = {}) {
  repositories = fakeRepositories(options);
  store = makeStore(() => repositories);
  return render(
    <ToastProvider>
      <StoreProvider store={store}>
        <ChildPhoneSection child={FAKE_CHILD} timeZone={TIME_ZONE} />
      </StoreProvider>
    </ToastProvider>,
  );
}

/** Runs the fake clock, letting the promises it releases settle. */
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

const section = () => screen.getByRole('region', { name: text.title });
const dialog = () => screen.getByRole('dialog', { name: dialogText.title });
const announced = () => within(dialog()).getByRole('status');

/** Lets the fake answers (promises and zero timers) settle. */
const settle = () => advance(50);

async function openPairing() {
  await settle();
  act(() => within(section()).getByRole('button', { name: text.connect }).click());
  await settle();
}

// requestAnimationFrame too: the store notifies React on the next frame (RTK's autoBatchEnhancer).
beforeEach(() =>
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'Date'],
  }),
);
afterEach(() => vi.useRealTimers());

describe('ChildPhoneSection', () => {
  it('without a phone: the text, the connect button and the one-phone notice', async () => {
    renderSection();
    await settle();
    expect(section()).toHaveTextContent(text.none);
    expect(section()).toHaveTextContent(text.onePhone);
    expect(within(section()).getByRole('button', { name: text.connect })).toBeVisible();
  });

  it('with a phone: platform and dates in the family timezone, and disconnect', async () => {
    vi.setSystemTime(new Date('2026-12-23T18:00:00Z'));
    renderSection({
      devices: { [FAKE_CHILD.id]: fakeDevice({ platform: 'ios', pairedAt: '2026-12-21T13:05:00Z', lastSeenAt: '2026-12-23T02:30:00Z' }) },
    });
    await settle();
    expect(section()).toHaveTextContent(text.connected);
    expect(section()).toHaveTextContent(`${text.platform}:iPhone`);
    // São Paulo is UTC−3: 02:30Z on the 23rd is 23:30 on the 22nd.
    expect(section()).toHaveTextContent(`${text.pairedAt}:${text.dateTime('21/12/2026', '10:05')}`);
    expect(section()).toHaveTextContent(`${text.lastSeen}:${text.dateTime('22/12/2026', '23:30')}`);

    act(() => within(section()).getByRole('button', { name: text.disconnect }).click());
    const confirm = screen.getByRole('dialog', { name: text.disconnectTitle(FAKE_CHILD.displayName) });
    expect(confirm).toHaveAccessibleDescription(text.disconnectDescription(FAKE_CHILD.displayName));
    act(() => within(confirm).getByRole('button', { name: text.disconnect }).click());
    await settle();
    expect(section()).toHaveTextContent(text.none);
  });

  it('opening creates a code: "123 456", its QR, the steps and the countdown; the phone connects', async () => {
    // Reads after the code: the one the new code causes, then one every 3 s: the 8th is at 21 s.
    renderSection({ pairAfterReads: { reads: 8, platform: 'android' } });
    await openPairing();
    expect(dialog()).toHaveTextContent('123 456');
    expect(within(dialog()).getByRole('img', { name: dialogText.qrLabel(FAKE_CHILD.displayName, '123 456') })).toBeVisible();
    expect(dialog()).toHaveTextContent(dialogText.steps(FAKE_CHILD.displayName));
    expect(dialog()).toHaveTextContent(dialogText.validFor('10:00'));
    expect(announced()).toHaveTextContent('');

    await advance(18_000);
    expect(dialog()).toHaveTextContent(dialogText.validFor('9:42'));
    expect(announced()).toHaveTextContent('');
    const reads = vi.spyOn(repositories.devices, 'getPairingStatus');
    await advance(3_000);
    expect(within(dialog()).getByRole('heading', { name: dialogText.connectedTitle })).toBeVisible();
    expect(dialog()).toHaveTextContent(dialogText.connectedPlatform('Android'));
    expect(announced()).toHaveTextContent(dialogText.announcements.connected);
    expect(dialog()).not.toHaveTextContent('123 456');
    // Connected: no more reads, even with the dialog still open.
    const afterConnect = reads.mock.calls.length;
    await advance(10 * PAIRING_POLL_MS);
    expect(reads.mock.calls.length).toBe(afterConnect);
  });

  it('announces only at 5 minutes, 1 minute and the end; expired, the code goes and "Gerar outro código" comes', async () => {
    renderSection();
    await openPairing();
    await advance(4 * 60_000 + 59_000);
    expect(announced()).toHaveTextContent('');
    expect(dialog()).toHaveTextContent(dialogText.validFor('5:01'));
    await advance(1_000);
    expect(announced()).toHaveTextContent(dialogText.announcements.fiveMinutes);
    await advance(3 * 60_000 + 59_000);
    expect(announced()).toHaveTextContent(dialogText.announcements.fiveMinutes);
    await advance(1_000);
    expect(announced()).toHaveTextContent(dialogText.announcements.oneMinute);
    await advance(60_000);
    expect(announced()).toHaveTextContent(dialogText.announcements.expired);
    expect(dialog()).not.toHaveTextContent('123 456');
    expect(within(dialog()).queryByRole('img')).toBeNull();

    act(() => within(dialog()).getByRole('button', { name: dialogText.newCode }).click());
    await settle();
    expect(dialog()).toHaveTextContent('123 456');
    expect(dialog()).toHaveTextContent(dialogText.validFor('10:00'));
  });

  it('closing stops the reads and forgets the code, also in the store', async () => {
    const reads = vi.fn((): Promise<ReturnType<typeof ok<PairingStatus>>> =>
      Promise.resolve(ok({ device: null, activeCode: null })),
    );
    renderSection({ getPairingStatus: reads });
    await openPairing();
    expect(dialog()).toHaveTextContent('123 456');
    await advance(3 * PAIRING_POLL_MS);
    const whileOpen = reads.mock.calls.length;
    // The section's read, the one after the code (invalidated), and one every 3 seconds.
    expect(whileOpen).toBeGreaterThanOrEqual(4);

    // The native close event is a browser task, not a timer: wait for it before moving the clock.
    const element = dialog();
    const closed = new Promise((resolve) => element.addEventListener('close', resolve, { once: true }));
    act(() => within(element).getByRole('button', { name: messages.ui.close }).click());
    await act(() => closed);
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
    await advance(10 * PAIRING_POLL_MS);
    expect(reads.mock.calls.length).toBe(whileOpen);
    expect(document.body).not.toHaveTextContent('123 456');
    expect(JSON.stringify(store.getState())).not.toContain(FAKE_PAIRING_CODE);
  });

  it('with the family channel live: no polling; a change of the devices reads the status and shows the phone', async () => {
    const live = new FakeFamilyLive();
    // Reads after the code: the one the new code causes, then the one the channel's change causes.
    renderSection({ live, pairAfterReads: { reads: 2, platform: 'ios' } });
    // The shell's subscription to the channel (LiveAppShell), and the context it needs.
    const channel = store.dispatch(api.endpoints.familyLive.initiate(FAKE_CONTEXT.family.id));
    store.dispatch(api.endpoints.getMyContext.initiate());
    await openPairing();
    const reads = vi.spyOn(repositories.devices, 'getPairingStatus');
    await advance(10 * PAIRING_POLL_MS);
    expect(reads).not.toHaveBeenCalled();
    expect(dialog()).toHaveTextContent('123 456');

    act(() => live.emit('devices'));
    await settle();
    expect(reads).toHaveBeenCalledOnce();
    expect(within(dialog()).getByRole('heading', { name: dialogText.connectedTitle })).toBeVisible();

    // The channel falls: the dialog would poll again (it is connected now, so it does not).
    act(() => live.setStatus('error'));
    await advance(3 * PAIRING_POLL_MS);
    expect(reads).toHaveBeenCalledOnce();
    channel.unsubscribe();
  });

  it('the channel down: the open dialog polls as a fallback', async () => {
    const live = new FakeFamilyLive('error');
    renderSection({ live });
    const channel = store.dispatch(api.endpoints.familyLive.initiate(FAKE_CONTEXT.family.id));
    store.dispatch(api.endpoints.getMyContext.initiate());
    await openPairing();
    const reads = vi.spyOn(repositories.devices, 'getPairingStatus');
    await advance(3 * PAIRING_POLL_MS);
    expect(reads.mock.calls.length).toBeGreaterThanOrEqual(3);
    channel.unsubscribe();
  });
});
