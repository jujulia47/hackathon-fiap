import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { infrastructureError, type MyContext } from '@hackathon/core';
import { colors } from '@hackathon/tokens';
import { act, fireEvent, screen, within } from 'expo-router/testing-library';
import { AppState, type AppStateStatus } from 'react-native';

import ChildLayout from '@/app/(child)/_layout';
import ChildHomeRoute from '@/app/(child)/home';
import TaskRoute from '@/app/(child)/task/[id]';
import { messages } from '@/messages/pt-BR';
import {
  FAKE_CHILD_CONTEXT,
  fakeOccurrence,
  fakeOccurrenceDetail,
  fakeRepositories,
  type FakeOptions,
} from '@/testing/fake-repositories';
import { freezeClock } from '@/testing/freeze-clock';
import { renderApp } from '@/testing/render-app';
import { testPreferences } from '@/testing/render-with-theme';

const text = messages.myDay;

const ROUTES = {
  '(child)/_layout': ChildLayout,
  '(child)/home': ChildHomeRoute,
  '(child)/task/[id]': TaskRoute,
};

// Luísa's day, 22/12 in São Paulo (UTC-3). The clock of the tests is 10h there.
const BED = fakeOccurrence({ id: 'bed', scheduledAt: '2026-12-22T10:00:00Z' }); // 7h, already past
const BACKPACK = fakeOccurrence({
  id: 'backpack',
  scheduledAt: '2026-12-22T22:00:00Z', // 19h
  task: { title: 'Preparar a mochila', icon: 'backpack', category: 'school', stepCount: 3 },
  crystals: 20,
});

const TEEN_CONTEXT: MyContext = { ...FAKE_CHILD_CONTEXT, mode: 'teen' };

async function openMyDay(options: FakeOptions = {}, preferences = {}) {
  const fakes = fakeRepositories({ userId: 'anonymous-1', ...options });
  await renderApp(ROUTES, fakes.all, '/home', preferences);
  await screen.findByTestId('my-day');
  return fakes;
}

beforeEach(() => freezeClock());

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('Meu dia', () => {
  it("reads today's occurrences of the signed-in child, in the family's day", async () => {
    const fakes = await openMyDay({ day: [BED, BACKPACK] });
    await screen.findByTestId('now-card');
    expect(fakes.occurrences.listOccurrences).toHaveBeenCalledWith({
      childIds: ['child-1'],
      from: '2026-12-22',
      to: '2026-12-22',
    });
    expect(screen.queryByText('O seu dia aparece aqui em breve.')).toBeNull();
  });

  it('greets by the period with the time in the family\'s time zone', async () => {
    await openMyDay({ day: [BED] });
    expect(screen.getByText('Bom dia, Luísa!')).toBeOnTheScreen();
    expect(screen.getByTestId('my-day-clock')).toHaveTextContent('São 10h');
  });

  it('with an occurrence past its time: the "Agora" card with it and the tone sentence', async () => {
    await openMyDay({ day: [BED, BACKPACK] });
    const card = await screen.findByTestId('now-card');
    expect(within(card).getByText(text.now)).toBeOnTheScreen();
    expect(within(card).getByText('Arrumar a cama')).toBeOnTheScreen();
    expect(within(card).getByText('às 7h')).toBeOnTheScreen();
    expect(within(card).getByText(messages.occurrenceStatus.todo)).toBeOnTheScreen();
    expect(within(card).getByText(text.tone.child.pastTime)).toBeOnTheScreen();
    // The card is one button, read with everything it shows.
    expect(card.props.accessibilityLabel).toContain('Arrumar a cama');
    expect(card.props.accessibilityLabel).toContain(text.tone.child.pastTime);
  });

  it('in review: "Vamos ajustar?" with the note; postponed: the "adiada para" tag', async () => {
    const review = fakeOccurrence({
      id: 'review',
      status: 'in_review',
      revisionNote: 'Faltou o travesseiro.',
      postponeCount: 1,
      scheduledAt: '2026-12-22T22:00:00Z',
    });
    await openMyDay({ day: [review] });
    const card = await screen.findByTestId('now-card');
    expect(within(card).getByText(text.tone.child.inReview)).toBeOnTheScreen();
    expect(within(card).getByText('Recado: Faltou o travesseiro.')).toBeOnTheScreen();
    expect(within(card).getByText('adiada para 19h')).toBeOnTheScreen();
    expect(within(card).queryByText('às 19h')).toBeNull();
  });

  it('awaiting confirmation: crystals "a caminho" in the day, and the next one is "Agora"', async () => {
    const waiting = fakeOccurrence({ id: 'waiting', status: 'awaiting_confirmation', crystals: 20 });
    await openMyDay({ day: [waiting, BACKPACK] });
    const card = await screen.findByTestId('now-card');
    expect(within(card).getByText('Preparar a mochila')).toBeOnTheScreen();
    expect(within(card).getByText(text.tone.child.upcoming)).toBeOnTheScreen();
    expect(screen.getByLabelText(messages.ui.crystalsPendingLabel(20))).toBeOnTheScreen();
  });

  it("the day's line: the periods as headers, each occurrence a card that opens the task", async () => {
    await openMyDay({ day: [BED, BACKPACK], details: [fakeOccurrenceDetail({ id: 'backpack' })] });
    const line = await screen.findByTestId('day-line');
    expect(within(line).getByRole('header', { name: text.periods.morning })).toBeOnTheScreen();
    expect(within(line).getByRole('header', { name: text.periods.night })).toBeOnTheScreen();
    expect(within(line).queryByRole('header', { name: text.periods.afternoon })).toBeNull();
    expect(within(line).getByText(text.steps(3))).toBeOnTheScreen();

    await fireEvent.press(within(line).getByTestId('occurrence-backpack'));
    expect(screen).toHavePathname('/task/backpack');
    expect(await screen.findByText('Preparar a mochila')).toBeOnTheScreen();
  });

  it('everything done: "Tudo feito por hoje", the done and not done ones still in their place', async () => {
    const done = fakeOccurrence({ id: 'done', status: 'done' });
    const missed = fakeOccurrence({ id: 'missed', status: 'not_done', scheduledAt: '2026-12-22T11:00:00Z' });
    await openMyDay({ day: [done, missed] });
    expect(await screen.findByText(text.allDone.child.title)).toBeOnTheScreen();
    expect(screen.queryByTestId('now-card')).toBeNull();
    const line = screen.getByTestId('day-line');
    expect(within(line).getByText(messages.occurrenceStatus.done)).toBeOnTheScreen();
    expect(within(line).getByText(messages.occurrenceStatus.not_done)).toBeOnTheScreen();
  });

  it('nothing today: "Nada para hoje" and no line; canceled ones do not count', async () => {
    await openMyDay({ day: [fakeOccurrence({ id: 'canceled', status: 'canceled' })] });
    expect(await screen.findByText(text.nothingToday.child.title)).toBeOnTheScreen();
    expect(screen.queryByTestId('day-line')).toBeNull();
  });

  it('loading: the loading state', async () => {
    const fakes = fakeRepositories({ userId: 'anonymous-1' });
    fakes.occurrences.listOccurrences.mockReturnValue(new Promise(() => {}));
    await renderApp(ROUTES, fakes.all, '/home');
    expect(await screen.findByLabelText(text.loading)).toBeOnTheScreen();
  });

  it('an error: the error state, and "Tentar de novo" reads the day again', async () => {
    const fakes = await openMyDay({ day: infrastructureError('offline') });
    expect(await screen.findByText(text.loadError)).toBeOnTheScreen();
    fakes.occurrences.listOccurrences.mockResolvedValue({ ok: true, value: [BED] });
    await fireEvent.press(screen.getByRole('button', { name: messages.ui.retry }));
    expect(await screen.findByTestId('now-card')).toBeOnTheScreen();
  });

  it('simple mode: only "Agora" and "Ver o resto do dia", which opens the line', async () => {
    await openMyDay({ day: [BED, BACKPACK] }, { simpleMode: true });
    await screen.findByTestId('now-card');
    expect(screen.queryByTestId('day-line')).toBeNull();
    expect(screen.queryByTestId(/^my-day-banner/, { includeHiddenElements: true })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: text.seeRestOfDay }));
    expect(screen.getByTestId('day-line')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: text.hideRestOfDay })).toBeOnTheScreen();
  });

  it("the period's tone in the background, but not in high contrast", async () => {
    const theme = testPreferences().theme;
    await openMyDay({ day: [BED] });
    expect(screen.getByTestId('my-day')).toHaveStyle({ backgroundColor: colors[theme]['period-morning'] });
  });

  it('high contrast: the page color, no tone', async () => {
    await openMyDay({ day: [BED] }, { theme: 'contrast-light', periodTint: null });
    expect(screen.getByTestId('my-day')).toHaveStyle({ backgroundColor: colors['contrast-light']['surface-page'] });
  });

  it('the banner of the period and the mode, hidden from screen readers', async () => {
    await openMyDay({ day: [BED] });
    // Hidden from screen readers: the default query does not find it at all.
    expect(screen.queryByTestId('my-day-banner-child-morning')).toBeNull();
    const banner = screen.getByTestId('my-day-banner-child-morning', { includeHiddenElements: true });
    expect(banner.props.accessible).toBe(false);
    expect(banner.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('teen at night: the teen banner and the direct sentences', async () => {
    freezeClock(new Date('2026-12-22T22:30:00Z')); // 19h30
    await openMyDay({ day: [BACKPACK], context: TEEN_CONTEXT });
    expect(screen.getByTestId('my-day-banner-teen-night', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('Boa noite, Luísa!')).toBeOnTheScreen();
    expect(within(await screen.findByTestId('now-card')).getByText(text.tone.teen.pastTime)).toBeOnTheScreen();
  });

  it('low stimulus: no illustration, the tone stays', async () => {
    const theme = testPreferences().theme;
    await openMyDay({ day: [BED] }, { lowStimulus: true });
    expect(screen.queryByTestId(/^my-day-banner/, { includeHiddenElements: true })).toBeNull();
    expect(screen.getByTestId('my-day')).toHaveStyle({ backgroundColor: colors[theme]['period-morning'] });
  });

  it('the greeting follows the clock, minute by minute, into the next period', async () => {
    freezeClock(new Date('2026-12-22T14:59:00Z')); // 11h59
    await openMyDay({ day: [BED] });
    expect(screen.getByText('Bom dia, Luísa!')).toBeOnTheScreen();
    expect(screen.getByTestId('my-day-clock')).toHaveTextContent('São 11h59');
    await act(() => jest.advanceTimersByTime(60_000));
    expect(screen.getByText('Boa tarde, Luísa!')).toBeOnTheScreen();
    expect(screen.getByTestId('my-day-clock')).toHaveTextContent('São 12h');
  });

  it('a change from Realtime reads the day again, without reloading the screen', async () => {
    const fakes = await openMyDay({ day: [BED] });
    await screen.findByTestId('now-card');
    expect(fakes.occurrences.subscribeToChildDay).toHaveBeenCalledWith('child-1', expect.any(Function), expect.any(Function));
    expect(fakes.occurrences.listOccurrences).toHaveBeenCalledTimes(1);

    fakes.occurrences.listOccurrences.mockResolvedValue({ ok: true, value: [BED, BACKPACK] });
    await act(() => fakes.channel.change());
    expect(await screen.findByTestId('occurrence-backpack')).toBeOnTheScreen();
    expect(fakes.occurrences.listOccurrences).toHaveBeenCalledTimes(2);
  });

  it('the channel closes in the background and opens again on return, with one read of the day', async () => {
    const listeners: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.push(listener as (state: AppStateStatus) => void);
      return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
    });
    const setAppState = (state: AppStateStatus) => act(() => listeners.forEach((listener) => listener(state)));

    const fakes = await openMyDay({ day: [BED] });
    await screen.findByTestId('now-card');
    expect(fakes.channel.open).toBe(1);

    await setAppState('background');
    expect(fakes.channel.open).toBe(0);

    fakes.occurrences.listOccurrences.mockResolvedValue({ ok: true, value: [BED, BACKPACK] });
    await setAppState('active');
    expect(fakes.channel.open).toBe(1);
    expect(await screen.findByTestId('occurrence-backpack')).toBeOnTheScreen();
  });

  it('pulling down reads the day again', async () => {
    const fakes = await openMyDay({ day: [BED] });
    await screen.findByTestId('now-card');
    fakes.occurrences.listOccurrences.mockResolvedValue({ ok: true, value: [BED, BACKPACK] });
    const scroll = screen.getByTestId('my-day-scroll');
    await act(async () => {
      await (scroll.props.refreshControl.props as { onRefresh: () => void }).onRefresh();
    });
    expect(await screen.findByTestId('occurrence-backpack')).toBeOnTheScreen();
  });
});
