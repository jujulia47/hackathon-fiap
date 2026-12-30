import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ok, type Occurrence, type OccurrenceDetail, type RepositoryResult } from '@hackathon/core';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useKeepAwake } from 'expo-keep-awake';
import { act, fireEvent, screen, within } from 'expo-router/testing-library';
import { AppState, type AppStateStatus } from 'react-native';

import ChildLayout from '@/app/(child)/_layout';
import ChildHomeRoute from '@/app/(child)/home';
import TaskRoute from '@/app/(child)/task/[id]';
import { errorMessage } from '@/lib/errors/error-message';
import { messages } from '@/messages/pt-BR';
import { FAKE_CHILD_CONTEXT, fakeOccurrenceDetail, fakeRepositories } from '@/testing/fake-repositories';
import { fabricStyleProblems } from '@/testing/fabric-styles';
import { freezeClock } from '@/testing/freeze-clock';
import { renderApp } from '@/testing/render-app';

jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));

const text = messages.task;

const ROUTES = {
  '(child)/_layout': ChildLayout,
  '(child)/home': ChildHomeRoute,
  '(child)/task/[id]': TaskRoute,
};

const STEP_TEXTS = ['Separar os cadernos', 'Guardar o estojo', 'Fechar o zíper'];
/** The checkbox of a step; the current one ends with ". Etapa de agora". */
const stepBox = (index: number) =>
  screen.getByRole('checkbox', { name: new RegExp(`^${text.stepLabel(index + 1, 3, STEP_TEXTS[index] ?? '')}(\\. ${text.currentStep})?$`) });
const button = (name: string) => screen.getByRole('button', { name });

/** Opens /task/occ-1 with Luísa's "Preparar a mochila" as given; returns the fakes. */
async function openTask(overrides: Partial<OccurrenceDetail> = {}) {
  const fakes = fakeRepositories({ userId: 'anonymous-1', details: [fakeOccurrenceDetail(overrides)] });
  await renderApp(ROUTES, fakes.all, '/task/occ-1');
  await screen.findByText('Preparar a mochila');
  return fakes;
}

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
const timerValue = () => screen.getByTestId('visual-timer').props.accessibilityValue?.text as string;

beforeEach(async () => {
  freezeClock();
  await AsyncStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('the guided task, by status', () => {
  it('header: icon, title, time, status, crystals and the way back', async () => {
    await openTask();
    expect(screen.getByText('às 19h')).toBeOnTheScreen();
    expect(screen.getByText(messages.occurrenceStatus.todo)).toBeOnTheScreen();
    expect(screen.getByLabelText(messages.ui.crystals(15))).toBeOnTheScreen();
    expect(button(text.back)).toBeOnTheScreen();
  });

  it('to do: "Começar" starts it; the steps and the clock appear', async () => {
    const fakes = await openTask();
    expect(screen.queryByText(text.pastTime)).toBeNull();
    await fireEvent.press(button(text.start));
    expect(fakes.occurrences.startOccurrence).toHaveBeenCalledWith('occ-1');
    expect(await screen.findByText(messages.occurrenceStatus.in_progress)).toBeOnTheScreen();
    expect(stepBox(0)).toBeOnTheScreen();
    expect(screen.getByTestId('visual-timer')).toBeOnTheScreen();
    expect(button(text.askHelp)).toBeOnTheScreen();
    expect(button(text.pause)).toBeOnTheScreen();
    expect(button(text.complete)).toBeOnTheScreen();
  });

  it('to do, past its time: "Ainda dá tempo."', async () => {
    await openTask({ scheduledAt: '2026-12-22T10:00:00Z' });
    expect(screen.getByText(text.pastTime)).toBeOnTheScreen();
  });

  it('in progress: each step is a checkbox that marks it; done is told by the state, not the color', async () => {
    const fakes = await openTask({ status: 'in_progress' });
    expect(stepBox(0)).not.toBeChecked();
    await fireEvent.press(stepBox(0));
    expect(fakes.occurrences.markStep).toHaveBeenCalledWith({ occurrenceId: 'occ-1', position: 0, done: true });
    expect(stepBox(0)).toBeChecked();
    // The next step is now the current one, also for the screen reader (its label says so).
    expect(within(stepBox(1)).getByText(text.currentStep)).toBeOnTheScreen();
    expect(stepBox(1)).toHaveAccessibleName(`${text.stepLabel(2, 3, STEP_TEXTS[1] ?? '')}. ${text.currentStep}`);
    expect(stepBox(0)).toHaveAccessibleName(text.stepLabel(1, 3, STEP_TEXTS[0] ?? ''));

    await fireEvent.press(stepBox(0));
    expect(fakes.occurrences.markStep).toHaveBeenLastCalledWith({ occurrenceId: 'occ-1', position: 0, done: false });
    expect(stepBox(0)).not.toBeChecked();
  });

  it('completing with steps left asks kindly, without blocking; with confirmation the crystals are on the way', async () => {
    const fakes = await openTask({ status: 'in_progress', completedStepPositions: [0] });
    await fireEvent.press(button(text.complete));
    expect(screen.getByText(text.stepsLeft(2))).toBeOnTheScreen();
    expect(fakes.occurrences.completeOccurrence).not.toHaveBeenCalled();

    await fireEvent.press(button(text.completeAnyway));
    expect(fakes.occurrences.completeOccurrence).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('+15 cristais a caminho')).toBeOnTheScreen();
    expect(screen.getByText(text.completionNote.crystals_on_the_way)).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: text.back })).toHaveLength(2);
  });

  it('"Continuar as etapas" goes back to the steps', async () => {
    const fakes = await openTask({ status: 'in_progress' });
    await fireEvent.press(button(text.complete));
    await fireEvent.press(button(text.keepGoing));
    expect(screen.queryByText(text.stepsLeft(3))).toBeNull();
    expect(fakes.occurrences.completeOccurrence).not.toHaveBeenCalled();
  });

  it('every step done and no confirmation: completes at once, "+15 cristais!"', async () => {
    const fakes = await openTask({ status: 'in_progress', completedStepPositions: [0, 1, 2], needsConfirmation: false });
    await fireEvent.press(button(text.complete));
    expect(fakes.occurrences.completeOccurrence).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('+15 cristais!')).toBeOnTheScreen();
    expect(screen.getByText(text.completionNote.crystals_earned)).toBeOnTheScreen();
    expect(screen.getByTestId('celebration')).toBeOnTheScreen();
  });

  it('paused: the steps done are kept, and "Retomar" resumes', async () => {
    const fakes = await openTask({ status: 'paused', completedStepPositions: [0] });
    expect(screen.getByText(text.pausedNote)).toBeOnTheScreen();
    expect(stepBox(0)).toBeChecked();
    expect(stepBox(1)).toBeDisabled();
    await fireEvent.press(button(text.resume));
    expect(fakes.occurrences.resumeOccurrence).toHaveBeenCalledWith('occ-1');
    expect(await screen.findByRole('button', { name: text.complete })).toBeOnTheScreen();
  });

  it('in review: "Vamos ajustar?" with the note, and "Ajustar" goes back to in progress', async () => {
    const fakes = await openTask({ status: 'in_review', revisionNote: 'Faltou o estojo.' });
    expect(screen.getByText(text.review.child)).toBeOnTheScreen();
    expect(screen.getByText('Recado: Faltou o estojo.')).toBeOnTheScreen();
    await fireEvent.press(button(text.adjust));
    expect(fakes.occurrences.adjustOccurrence).toHaveBeenCalledWith('occ-1');
    expect(await screen.findByRole('button', { name: text.complete })).toBeOnTheScreen();
  });

  it.each(['awaiting_confirmation', 'done', 'not_done', 'canceled'] as const)('%s: read only, with its sentence', async (status) => {
    await openTask({ status });
    expect(screen.getByText(text.readOnly.child[status])).toBeOnTheScreen();
    for (const name of [text.start, text.complete, text.resume, text.adjust, text.askHelp]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
  });

  it('a teen reads the direct sentences', async () => {
    const fakes = fakeRepositories({
      userId: 'anonymous-1',
      context: { ...FAKE_CHILD_CONTEXT, mode: 'teen' },
      details: [fakeOccurrenceDetail({ status: 'awaiting_confirmation' })],
    });
    await renderApp(ROUTES, fakes.all, '/task/occ-1');
    expect(await screen.findByText(text.readOnly.teen.awaiting_confirmation)).toBeOnTheScreen();
  });

  it('an occurrence that is not hers: "não encontramos"', async () => {
    const fakes = fakeRepositories({ userId: 'anonymous-1' });
    await renderApp(ROUTES, fakes.all, '/task/other');
    expect(await screen.findByText(text.notFound)).toBeOnTheScreen();
  });
});

describe('help', () => {
  it('asks with the current step, holds the clock, and "A ajuda chegou!" comes through the channel', async () => {
    const fakes = await openTask({ status: 'in_progress', completedStepPositions: [0] });
    await fireEvent.press(button(text.askHelp));
    expect(fakes.occurrences.requestHelp).toHaveBeenCalledWith({ occurrenceId: 'occ-1', stepPosition: 1 });
    expect(await screen.findByText(text.helpRequested)).toBeOnTheScreen();
    // Help is an event: still in progress, the clock held, and the child can resume it.
    expect(screen.getByText(messages.occurrenceStatus.in_progress)).toBeOnTheScreen();
    expect(screen.getByText(text.timer.paused)).toBeOnTheScreen();
    await fireEvent.press(button(text.timer.resume));
    expect(button(text.timer.pause)).toBeOnTheScreen();

    fakes.guardian.attendHelp('occ-1');
    await act(() => fakes.occurrenceChannel.change());
    expect(await screen.findByText(text.helpArrived)).toBeOnTheScreen();
    expect(screen.queryByText(text.helpRequested)).toBeNull();
  });
});

describe('real time and errors', () => {
  it('a change by the guardians shows without reloading (approved)', async () => {
    const fakes = await openTask({ status: 'awaiting_confirmation' });
    fakes.guardian.update('occ-1', { status: 'done' });
    await act(() => fakes.occurrenceChannel.change());
    expect(await screen.findByText(text.readOnly.child.done)).toBeOnTheScreen();
  });

  it('a transition error (the guardians canceled it) shows the sentence and reads the occurrence again', async () => {
    const fakes = await openTask({ status: 'in_progress' });
    fakes.guardian.update('occ-1', { status: 'canceled' });
    await fireEvent.press(button(text.pause));
    expect(await screen.findByText(errorMessage({ kind: 'rule', code: 'invalid_transition' }))).toBeOnTheScreen();
    expect(await screen.findByText(text.readOnly.child.canceled)).toBeOnTheScreen();
    expect(fakes.occurrences.getOccurrence.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("the task's channel closes in the background and opens again on return, with one read", async () => {
    const setAppState = fakeAppState();
    const fakes = await openTask({ status: 'awaiting_confirmation' });
    expect(fakes.occurrenceChannel.open).toBe(1);
    await setAppState('background');
    expect(fakes.occurrenceChannel.open).toBe(0);
    fakes.guardian.update('occ-1', { status: 'in_review', revisionNote: 'Faltou o estojo.' });
    await setAppState('active');
    expect(fakes.occurrenceChannel.open).toBe(1);
    expect(await screen.findByText(text.review.child)).toBeOnTheScreen();
  });

  it('a double tap calls the function once', async () => {
    const fakes = await openTask();
    let finish: (value: Awaited<RepositoryResult<Occurrence>>) => void = () => {};
    fakes.occurrences.startOccurrence.mockImplementationOnce(
      () => new Promise((resolve) => (finish = resolve)) as RepositoryResult<Occurrence>,
    );
    const start = button(text.start);
    await fireEvent.press(start);
    await fireEvent.press(start);
    expect(fakes.occurrences.startOccurrence).toHaveBeenCalledTimes(1);
    expect(screen.getByText(text.starting)).toBeOnTheScreen();
    await act(async () => finish(ok({ ...fakeOccurrenceDetail(), status: 'in_progress' })));
  });
});

describe('the suggested time', () => {
  it('empties with the time, is read once a minute, and at zero says "Continue no seu ritmo." without changing state', async () => {
    const fakes = await openTask({ status: 'in_progress' });
    expect(screen.getByText('2:00')).toBeOnTheScreen();
    expect(timerValue()).toBe('Faltam 2 minutos');
    await tick(30_000);
    expect(screen.getByText('1:30')).toBeOnTheScreen();
    expect(timerValue()).toBe('Faltam 2 minutos');
    await tick(31_000);
    expect(timerValue()).toBe('Falta 1 minuto');
    await tick(60_000);
    expect(screen.getAllByText(text.timer.finished).length).toBeGreaterThan(0);
    expect(screen.getByText(messages.occurrenceStatus.in_progress)).toBeOnTheScreen();
    expect(fakes.occurrences.pauseOccurrence).not.toHaveBeenCalled();
    expect(fakes.occurrences.completeOccurrence).not.toHaveBeenCalled();
  });

  it('only with a timer on the task', async () => {
    await openTask({ status: 'in_progress', task: { ...fakeOccurrenceDetail().task, timerMinutes: null } });
    expect(screen.queryByTestId('visual-timer')).toBeNull();
  });

  it('holds in the background and keeps the time spent on the phone', async () => {
    const setAppState = fakeAppState();
    await openTask({ status: 'in_progress' });
    await tick(30_000);
    await setAppState('background');
    expect(screen.getByText(text.timer.paused)).toBeOnTheScreen();
    await tick(60_000);
    expect(screen.getByText('1:30')).toBeOnTheScreen();
    const saved = JSON.parse((await AsyncStorage.getItem('suggested-timer:occ-1')) ?? 'null') as {
      elapsedSeconds: number;
      paused: boolean;
    };
    expect(saved.paused).toBe(true);
    expect(Math.round(saved.elapsedSeconds)).toBe(30);
    // The child resumes it.
    await setAppState('active');
    await fireEvent.press(button(text.timer.resume));
    await tick(10_000);
    expect(screen.getByText('1:20')).toBeOnTheScreen();
  });

  it('after closing the app, the clock goes on from the time kept, held until the child resumes it', async () => {
    await AsyncStorage.setItem('suggested-timer:occ-1', JSON.stringify({ elapsedSeconds: 30, paused: true }));
    await openTask({ status: 'in_progress' });
    expect(await screen.findByText('1:30')).toBeOnTheScreen();
    expect(screen.getByText(text.timer.paused)).toBeOnTheScreen();
    await fireEvent.press(button(text.timer.resume));
    await tick(10_000);
    expect(screen.getByText('1:20')).toBeOnTheScreen();
  });

  it('pausing the task stops the clock', async () => {
    await openTask({ status: 'in_progress' });
    await tick(10_000);
    await fireEvent.press(button(text.pause));
    await screen.findByRole('button', { name: text.resume });
    await tick(30_000);
    expect(screen.getByText('1:50')).toBeOnTheScreen();
  });
});

describe('focus mode', () => {
  it('only the title, the current step, the clock and "Parar" first; the screen stays on; no notices', async () => {
    await openTask({
      status: 'in_progress',
      completedStepPositions: [0],
      helpRequests: [{ id: 'help-0', occurrenceId: 'occ-1', stepPosition: 1, createdAt: '2026-12-22T12:00:00Z', attendedAt: null }],
    });
    expect(screen.getByText(text.helpRequested)).toBeOnTheScreen();
    await fireEvent.press(button(text.focus));

    const focus = screen.getByTestId('focus-mode');
    expect(within(focus).getAllByRole('button')[0]).toHaveAccessibleName(text.stop);
    expect(within(focus).getByLabelText(`${text.currentStep}: Guardar o estojo`)).toBeOnTheScreen();
    expect(within(focus).getByTestId('visual-timer')).toBeOnTheScreen();
    expect(screen.queryByText(text.helpRequested)).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(useKeepAwake).toHaveBeenCalled();
  });

  // B3-9b: a transform (or another processed style key) left as undefined crashes Fabric on Android.
  it('no style Fabric refuses: the guided task in progress, then the focus mode, released and pressed', async () => {
    await openTask({ status: 'in_progress', completedStepPositions: [0] });
    expect(fabricStyleProblems(screen.container)).toEqual([]);
    await fireEvent.press(button(text.focus));
    expect(screen.getByTestId('focus-mode')).toBeOnTheScreen();
    expect(fabricStyleProblems(screen.container)).toEqual([]);
  });

  it('open until the suggested time ends: Concentração, said once to the database', async () => {
    const fakes = await openTask({ status: 'in_progress' });
    await fireEvent.press(button(text.focus));
    await tick(60_000);
    expect(fakes.occurrences.finishFocus).not.toHaveBeenCalled();
    await tick(61_000);
    expect(fakes.occurrences.finishFocus).toHaveBeenCalledTimes(1);
    expect(fakes.occurrences.finishFocus).toHaveBeenCalledWith('occ-1');
    await tick(60_000);
    expect(fakes.occurrences.finishFocus).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('focus-mode')).toBeOnTheScreen();
  });

  it('opened after the time already ended, or left before it ends: no Concentração', async () => {
    const fakes = await openTask({ status: 'in_progress' });
    await tick(121_000);
    await fireEvent.press(button(text.focus));
    await tick(10_000);
    expect(fakes.occurrences.finishFocus).not.toHaveBeenCalled();
  });

  it('"Parar" pauses the task and leaves the focus mode', async () => {
    const fakes = await openTask({ status: 'in_progress' });
    await fireEvent.press(button(text.focus));
    await fireEvent.press(button(text.stop));
    expect(fakes.occurrences.pauseOccurrence).toHaveBeenCalledWith('occ-1');
    expect(await screen.findByRole('button', { name: text.resume })).toBeOnTheScreen();
    expect(screen.queryByTestId('focus-mode')).toBeNull();
  });
});
