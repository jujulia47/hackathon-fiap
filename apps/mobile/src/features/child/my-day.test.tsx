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
import { fabricStyleProblems } from '@/testing/fabric-styles';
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

  it('with an occurrence past its time: the "Agora" card with its band, square, details and tone', async () => {
    await openMyDay({ day: [BED, BACKPACK] });
    const card = await screen.findByTestId('now-card');
    expect(within(card).getByLabelText(text.now)).toHaveTextContent('AGORA');
    expect(within(card).getByText('Arrumar a cama')).toBeOnTheScreen();
    expect(within(card).getByText('Casa · às 7h')).toBeOnTheScreen();
    expect(within(card).getByText(text.tone.child.pastTime)).toBeOnTheScreen();
    expect(within(card).getByTestId('category-square-home', { includeHiddenElements: true })).toBeTruthy();
    expect(within(card).getByRole('button', { name: text.nowAction.todo })).toBeOnTheScreen();
    expect(within(card).getByLabelText(messages.ui.crystals(10))).toBeOnTheScreen();
  });

  it('the "Agora" card: the period\'s accent border and band, in each theme', async () => {
    await openMyDay({ day: [BED] });
    const theme = testPreferences().theme;
    expect(await screen.findByTestId('now-card')).toHaveStyle({
      borderWidth: 2,
      borderColor: colors[theme]['period-morning-accent'],
      backgroundColor: colors[theme]['surface-card'],
    });
    expect(screen.getByTestId('now-band')).toHaveStyle({ backgroundColor: colors[theme]['period-morning-band'] });
  });

  it('"Começar" on the "Agora" card starts the task and opens it', async () => {
    const fakes = await openMyDay({ day: [BED], details: [fakeOccurrenceDetail({ id: 'bed' })] });
    await fireEvent.press(await screen.findByRole('button', { name: text.nowAction.todo }));
    expect(fakes.occurrences.startOccurrence).toHaveBeenCalledWith('bed');
    expect(fakes.occurrences.startOccurrence).toHaveBeenCalledTimes(1);
    expect(screen).toHavePathname('/task/bed');
  });

  it('in progress: "Continuar" opens the task without calling an action', async () => {
    const going = fakeOccurrence({ id: 'going', status: 'in_progress' });
    const fakes = await openMyDay({ day: [going], details: [fakeOccurrenceDetail({ id: 'going', status: 'in_progress' })] });
    await fireEvent.press(await screen.findByRole('button', { name: text.nowAction.in_progress }));
    expect(fakes.occurrences.startOccurrence).not.toHaveBeenCalled();
    expect(fakes.occurrences.resumeOccurrence).not.toHaveBeenCalled();
    expect(screen).toHavePathname('/task/going');
  });

  it('in review: "Vamos ajustar?" with the note; postponed: the tag "Adiada para 19h"', async () => {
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
    expect(within(card).getByText('Casa')).toBeOnTheScreen();
    expect(within(card).getByText('Adiada para 19h')).toBeOnTheScreen();
    expect(within(card).getByRole('button', { name: text.nowAction.in_review })).toBeOnTheScreen();
  });

  it('awaiting confirmation: the dashed gold mark in the list, and the next one is "Agora"', async () => {
    const waiting = fakeOccurrence({ id: 'waiting', status: 'awaiting_confirmation', crystals: 20, needsConfirmation: true });
    await openMyDay({ day: [waiting, BACKPACK] });
    const card = await screen.findByTestId('now-card');
    expect(within(card).getByText('Preparar a mochila')).toBeOnTheScreen();
    expect(within(card).getByText('Escola · 3 etapas · às 19h')).toBeOnTheScreen();
    expect(within(card).getByText(text.tone.child.upcoming)).toBeOnTheScreen();
    const row = within(screen.getByTestId('day-line')).getByTestId('occurrence-waiting');
    expect(row.props.accessibilityLabel).toBe(
      ['Arrumar a cama', '7h', messages.ui.crystalsPendingLabel(20), messages.taskCard.withConfirmation, messages.statusMark.awaiting_confirmation].join('. '),
    );
  });

  it('the "Agora" occurrence is not repeated in the list', async () => {
    await openMyDay({ day: [BED, BACKPACK] });
    await screen.findByTestId('now-card');
    const line = screen.getByTestId('day-line');
    expect(within(line).queryByTestId('occurrence-bed')).toBeNull();
    expect(within(line).getByTestId('occurrence-backpack')).toBeOnTheScreen();
  });

  it('progress: "Um passo de cada vez", done and awaiting confirmation count, canceled does not', async () => {
    const day = [
      fakeOccurrence({ id: 'a', status: 'done' }),
      fakeOccurrence({ id: 'b', status: 'awaiting_confirmation' }),
      fakeOccurrence({ id: 'c', status: 'canceled' }),
      BACKPACK,
      fakeOccurrence({ id: 'd', status: 'not_done' }),
      fakeOccurrence({ id: 'e', scheduledAt: '2026-12-22T15:30:00Z' }),
    ];
    await openMyDay({ day });
    const progress = await screen.findByTestId('day-progress');
    expect(within(progress).getByText(text.progress.child.title)).toBeOnTheScreen();
    const ring = within(progress).getByRole('progressbar');
    expect(ring.props.accessibilityValue).toEqual({ min: 0, max: 5, now: 2, text: '2 de 5 feitas hoje' });
    // "Seu dia, no seu ritmo" counts the day's activities (not the canceled one).
    expect(screen.getByText(text.dayTitle.child)).toBeOnTheScreen();
    expect(screen.getByText('5 atividades')).toBeOnTheScreen();
  });

  it("the day's list: the period's icon and name, one card per period with dividers, rows that open the task", async () => {
    const lunch = fakeOccurrence({ id: 'lunch', scheduledAt: '2026-12-22T22:30:00Z' }); // 19h30
    await openMyDay({ day: [BED, BACKPACK, lunch], details: [fakeOccurrenceDetail({ id: 'backpack' })] });
    const line = await screen.findByTestId('day-line');
    // BED is "Agora": the morning has nothing else, so only the night group shows.
    expect(within(line).queryByTestId('day-group-morning')).toBeNull();
    const night = within(line).getByTestId('day-group-night');
    expect(within(night).getByRole('header', { name: text.periods.night })).toBeOnTheScreen();
    expect(within(night).getAllByTestId('divider', { includeHiddenElements: true })).toHaveLength(1);
    const row = within(night).getByTestId('occurrence-backpack');
    expect(within(row).getByTestId('category-square-school', { includeHiddenElements: true })).toBeTruthy();
    expect(within(row).getByText('19h')).toBeOnTheScreen();
    expect(within(row).getByText('20')).toBeOnTheScreen();

    await fireEvent.press(row);
    expect(screen).toHavePathname('/task/backpack');
    expect(await screen.findByText('Preparar a mochila')).toBeOnTheScreen();
  });

  it('everything done: "Tudo feito por hoje", the done and not done ones still in the list', async () => {
    const done = fakeOccurrence({ id: 'done', status: 'done' });
    const missed = fakeOccurrence({ id: 'missed', status: 'not_done', scheduledAt: '2026-12-22T11:00:00Z' });
    await openMyDay({ day: [done, missed] });
    expect(await screen.findByText(text.allDone.child.title)).toBeOnTheScreen();
    expect(screen.queryByTestId('now-card')).toBeNull();
    const line = screen.getByTestId('day-line');
    expect(within(line).getByLabelText(messages.statusMark.done)).toBeOnTheScreen();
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

  // B3-9b: a transform (or another processed style key) left as undefined crashes Fabric on Android.
  it('no style Fabric refuses: the "Agora" card, the ring and the list in every status, released and pressed', async () => {
    const day = [
      fakeOccurrence({ id: 'a', status: 'done' }),
      fakeOccurrence({ id: 'b', status: 'awaiting_confirmation', needsConfirmation: true }),
      fakeOccurrence({ id: 'c', status: 'canceled' }),
      fakeOccurrence({ id: 'd', status: 'not_done' }),
      fakeOccurrence({ id: 'e', status: 'in_progress', scheduledAt: '2026-12-22T15:30:00Z' }),
      fakeOccurrence({ id: 'f', status: 'in_review', scheduledAt: '2026-12-22T19:00:00Z' }),
      BACKPACK,
    ];
    await openMyDay({ day });
    await screen.findByTestId('now-card');
    expect(fabricStyleProblems(screen.container)).toEqual([]);
  });

  it('no style Fabric refuses in simple mode, with the rest of the day open', async () => {
    await openMyDay({ day: [BED, BACKPACK] }, { simpleMode: true });
    await screen.findByTestId('now-card');
    await fireEvent.press(screen.getByRole('button', { name: text.seeRestOfDay }));
    expect(fabricStyleProblems(screen.container)).toEqual([]);
  });

  it('high contrast: the neutral page, the cards with the line', async () => {
    await openMyDay({ day: [BED, BACKPACK] }, { theme: 'contrast-light', periodTint: null });
    expect(screen.getByTestId('my-day')).toHaveStyle({ backgroundColor: colors['contrast-light']['surface-page'] });
    expect(await screen.findByTestId('now-card')).toHaveStyle({ borderColor: colors['contrast-light'].focus });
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

  it('low stimulus: no illustration, the period\'s page stays', async () => {
    const theme = testPreferences().theme;
    await openMyDay({ day: [BED] }, { lowStimulus: true });
    expect(screen.queryByTestId(/^my-day-banner/, { includeHiddenElements: true })).toBeNull();
    expect(screen.getByTestId('my-day')).toHaveStyle({ backgroundColor: colors[theme]['period-morning-page'] });
  });

  // The four periods, in each mode: the clock and the theme's period agree (the theme follows the clock).
  const PERIODS = [
    { period: 'morning', clock: '2026-12-22T11:00:00Z', theme: 'light', greeting: 'Bom dia, Luísa!', file: 'morning' },
    { period: 'afternoon', clock: '2026-12-22T18:20:00Z', theme: 'light', greeting: 'Boa tarde, Luísa!', file: 'afternoon' },
    { period: 'evening', clock: '2026-12-22T20:30:00Z', theme: 'light', greeting: 'Boa tarde, Luísa!', file: 'evening' },
    { period: 'night', clock: '2026-12-22T23:30:00Z', theme: 'dark', greeting: 'Boa noite, Luísa!', file: 'night' },
  ] as const;

  describe.each(['child', 'teen'] as const)('in the %s mode', (mode) => {
    it.each(PERIODS)('$period: the page, the banner, the greeting and the "Agora" band of the period', async (setup) => {
      freezeClock(new Date(setup.clock));
      const late = fakeOccurrence({ id: 'late', scheduledAt: '2026-12-23T02:30:00Z' }); // 23h30, always ahead
      await openMyDay(
        { day: [late], context: mode === 'teen' ? TEEN_CONTEXT : FAKE_CHILD_CONTEXT },
        { period: setup.period, periodTint: setup.period, theme: setup.theme },
      );
      expect(screen.getByTestId('my-day')).toHaveStyle({ backgroundColor: colors[setup.theme][`period-${setup.period}-page`] });
      expect(screen.getByTestId(`my-day-banner-${mode}-${setup.file}`, { includeHiddenElements: true })).toBeTruthy();
      expect(screen.getByText(setup.greeting)).toBeOnTheScreen();
      expect(screen.getByTestId('now-band')).toHaveStyle({ backgroundColor: colors[setup.theme][`period-${setup.period}-band`] });
      const card = screen.getByTestId('now-card');
      expect(within(card).getByText(text.tone[mode].upcoming)).toBeOnTheScreen();
      expect(screen.getByText(text.progress[mode].title)).toBeOnTheScreen();
    });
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

  it('a correction of an approval comes back live as "Vamos ajustar?" with the note, no punishment', async () => {
    const done = fakeOccurrence({ id: 'bed', status: 'done', mark: 'independent', scheduledAt: '2026-12-22T10:00:00Z' });
    const fakes = await openMyDay({ day: [done, BACKPACK] });
    await screen.findByTestId('now-card');
    fakes.occurrences.listOccurrences.mockResolvedValue({
      ok: true,
      value: [{ ...done, status: 'in_review', mark: null, revisionNote: 'Faltou guardar o travesseiro.', correctionCount: 1 }, BACKPACK],
    });
    await act(() => fakes.channel.change());
    const card = await screen.findByTestId('now-card');
    expect(await within(card).findByText(text.tone.child.inReview)).toBeOnTheScreen();
    expect(within(card).getByText('Recado: Faltou guardar o travesseiro.')).toBeOnTheScreen();
  });

  it('a reconnection of the channel reads the day again', async () => {
    const fakes = await openMyDay({ day: [BED] });
    await screen.findByTestId('now-card');
    const reads = fakes.occurrences.listOccurrences.mock.calls.length;
    fakes.occurrences.listOccurrences.mockResolvedValue({ ok: true, value: [BED, BACKPACK] });
    await act(() => fakes.channel.reconnect());
    expect(await screen.findByTestId('occurrence-backpack')).toBeOnTheScreen();
    expect(fakes.occurrences.listOccurrences.mock.calls.length).toBe(reads + 1);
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
