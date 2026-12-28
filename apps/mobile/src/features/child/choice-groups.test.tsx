import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ruleError, type MyContext } from '@hackathon/core';
import { fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import ChildLayout from '@/app/(child)/_layout';
import ChildHomeRoute from '@/app/(child)/home';
import TaskRoute from '@/app/(child)/task/[id]';
import { messages } from '@/messages/pt-BR';
import {
  FAKE_CHILD_CONTEXT,
  fakeChoiceDay,
  fakeGroupOccurrence,
  fakeOccurrence,
  fakeRepositories,
  type FakeOptions,
} from '@/testing/fake-repositories';
import { freezeClock } from '@/testing/freeze-clock';
import { renderApp } from '@/testing/render-app';

const text = messages.myDay;
const ROUTES = {
  '(child)/_layout': ChildLayout,
  '(child)/home': ChildHomeRoute,
  '(child)/task/[id]': TaskRoute,
};

// Luísa's day, 22/12 in São Paulo (UTC-3). The clock of the tests is 10h there.
const BED = fakeOccurrence({ id: 'bed', scheduledAt: '2026-12-22T10:00:00Z' }); // 7h, the "Agora"

// "Ajudar em casa", Escolha 1 de 3, at 16h: water the plants or set the table.
const PLANTS = fakeGroupOccurrence({ id: 'plants', crystals: 15 }, 'group-1', 0, { title: 'Regar as plantas', icon: 'leaf', category: 'home' });
const TABLE = fakeGroupOccurrence({ id: 'table', crystals: 10 }, 'group-1', 1, { title: 'Pôr a mesa', icon: 'fork', category: 'home' });
const ONE_OF_THREE = fakeChoiceDay();

// "Depois da escola", Escolha a ordem, all at 16h in the guardians' order.
const ORDER_DAY = fakeChoiceDay({ id: 'order-day', groupId: 'group-2', group: { kind: 'order', title: 'Depois da escola' } });
const homework = (overrides = {}) =>
  fakeGroupOccurrence({ id: 'homework', ...overrides }, 'group-2', 0, { title: 'Fazer a lição', icon: 'book', category: 'school' });
const reading = (overrides = {}) =>
  fakeGroupOccurrence({ id: 'reading', ...overrides }, 'group-2', 1, { title: 'Ler um livro', icon: 'book', category: 'school' });
const bath = (overrides = {}) =>
  fakeGroupOccurrence({ id: 'bath', ...overrides }, 'group-2', 2, { title: 'Tomar banho', icon: 'bath', category: 'self_care' });

const optionName = (title: string, crystals: number) => text.choice.optionLabel(title, messages.ui.crystals(crystals));

async function openMyDay(options: FakeOptions = {}) {
  const fakes = fakeRepositories({ userId: 'anonymous-1', ...options });
  await renderApp(ROUTES, fakes.all, '/home');
  await screen.findByTestId('my-day');
  return fakes;
}

/** The order of the tasks in the day's list, by their test ids. */
const listOrder = () =>
  within(screen.getByTestId('day-line'))
    .queryAllByTestId(/^occurrence-/)
    .map((row) => String(row.props.testID).replace('occurrence-', ''));

beforeEach(() => freezeClock());

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('Escolha 1 de 3', () => {
  it('"Você escolhe": the options as large buttons (square, title, crystals), counted once in the progress', async () => {
    const fakes = await openMyDay({ day: [BED, PLANTS, TABLE], choiceDays: [ONE_OF_THREE] });
    const card = await screen.findByTestId('choice-choice-day-1');
    expect(fakes.occurrences.listChoiceDays).toHaveBeenCalledWith({ childIds: ['child-1'], from: '2026-12-22', to: '2026-12-22' });
    expect(within(card).getByText(text.choice.title)).toBeOnTheScreen();
    expect(within(card).getByText('Ajudar em casa')).toBeOnTheScreen();
    expect(within(card).getByText(text.choice.tone.child)).toBeOnTheScreen();
    const plants = within(card).getByRole('button', { name: optionName('Regar as plantas', 15) });
    expect(within(plants).getByTestId('category-square-home', { includeHiddenElements: true })).toBeTruthy();
    expect(within(card).getByRole('button', { name: optionName('Pôr a mesa', 10) })).toBeOnTheScreen();
    // The bed and the group: two things today, not three.
    expect(screen.getByText(text.progress.child.count(0, 2), { includeHiddenElements: true })).toBeOnTheScreen();
    // The options are not rows of the list until chosen.
    expect(listOrder()).toEqual([]);
  });

  it('choosing: the chosen one becomes the day\'s task, the other leaves the list, "Trocar" stays', async () => {
    const fakes = await openMyDay({ day: [BED, PLANTS, TABLE], choiceDays: [ONE_OF_THREE] });
    await fireEvent.press(await screen.findByRole('button', { name: optionName('Pôr a mesa', 10) }));
    expect(fakes.occurrences.chooseOption).toHaveBeenCalledWith({ choiceDayId: 'choice-day-1', occurrenceId: 'table' });

    await screen.findByTestId('occurrence-table');
    expect(screen.queryByTestId('choice-choice-day-1')).toBeNull();
    expect(screen.queryByTestId('occurrence-plants')).toBeNull();
    expect(screen.getByText(text.choice.chosenFrom('Ajudar em casa'))).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: text.choice.change })).toBeOnTheScreen();
    expect(screen.getByText(text.progress.child.count(0, 2), { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('"Trocar" before starting: the options again, the current one marked; another choice replaces it', async () => {
    const chosen = fakeChoiceDay({ chosenOccurrenceId: 'table', chosenAt: '2026-12-22T12:00:00Z' });
    const plantsAside = { ...PLANTS, status: 'canceled' as const, canceledReason: 'not_chosen' as const };
    const fakes = await openMyDay({ day: [BED, plantsAside, TABLE], choiceDays: [chosen] });

    await fireEvent.press(await screen.findByRole('button', { name: text.choice.change }));
    const card = screen.getByTestId('choice-choice-day-1');
    expect(within(card).getByRole('button', { name: optionName('Pôr a mesa', 10) })).toBeSelected();
    expect(within(card).getByRole('button', { name: optionName('Regar as plantas', 15) })).not.toBeSelected();

    // "Manter esta" goes back without calling anything.
    await fireEvent.press(within(card).getByRole('button', { name: text.choice.keep }));
    expect(screen.queryByTestId('choice-choice-day-1')).toBeNull();
    expect(fakes.occurrences.chooseOption).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: text.choice.change }));
    await fireEvent.press(screen.getByRole('button', { name: optionName('Regar as plantas', 15) }));
    expect(fakes.occurrences.chooseOption).toHaveBeenCalledWith({ choiceDayId: 'choice-day-1', occurrenceId: 'plants' });
    await screen.findByTestId('occurrence-plants');
    expect(screen.queryByTestId('occurrence-table')).toBeNull();
    expect(screen.queryByTestId('choice-choice-day-1')).toBeNull();
  });

  it('locked once started: no "Trocar", on the "Agora" card or in the list', async () => {
    const chosen = fakeChoiceDay({ chosenOccurrenceId: 'table', chosenAt: '2026-12-22T12:00:00Z' });
    const started = { ...TABLE, status: 'in_progress' as const };
    await openMyDay({ day: [BED, { ...PLANTS, status: 'canceled', canceledReason: 'not_chosen' }, started], choiceDays: [chosen] });
    const now = await screen.findByTestId('now-card');
    // In progress goes first: the chosen one is the "Agora", with the group's name and no "Trocar".
    expect(within(now).getByText('Pôr a mesa')).toBeOnTheScreen();
    expect(within(now).getByText(text.choice.chosenFrom('Ajudar em casa'))).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: text.choice.change })).toBeNull();
  });

  it('started meanwhile on another screen: the database refuses (choice_locked) and the card says why', async () => {
    const chosen = fakeChoiceDay({ chosenOccurrenceId: 'table', chosenAt: '2026-12-22T12:00:00Z' });
    const fakes = await openMyDay({ day: [BED, { ...PLANTS, status: 'canceled', canceledReason: 'not_chosen' }, TABLE], choiceDays: [chosen] });
    fakes.occurrences.chooseOption.mockImplementationOnce(() => Promise.resolve({ ok: false, error: ruleError('choice_locked') }) as never);
    await fireEvent.press(await screen.findByRole('button', { name: text.choice.change }));
    await fireEvent.press(screen.getByRole('button', { name: optionName('Regar as plantas', 15) }));
    expect(await screen.findByText(messages.errors.rule.choice_locked)).toBeOnTheScreen();
  });

  it('the "Agora" is the choice when it is the next thing of the day', async () => {
    const early = [PLANTS, TABLE].map((option) => ({ ...option, scheduledAt: '2026-12-22T12:00:00Z' })); // 9h
    await openMyDay({ day: early, choiceDays: [ONE_OF_THREE] });
    expect(await screen.findByTestId('choice-choice-day-1')).toBeOnTheScreen();
    expect(screen.queryByTestId('now-card')).toBeNull();
  });

  it('teen: the shorter tone', async () => {
    const teen: MyContext = { ...FAKE_CHILD_CONTEXT, mode: 'teen' };
    await openMyDay({ context: teen, day: [BED, PLANTS, TABLE], choiceDays: [ONE_OF_THREE] });
    expect(await screen.findByText(text.choice.tone.teen)).toBeOnTheScreen();
  });
});

describe('Escolha a ordem', () => {
  it('"Subir" and "Descer" move a task (announced), "Pronto" saves the order and the list follows it', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    const fakes = await openMyDay({ day: [BED, homework(), reading(), bath()], choiceDays: [ORDER_DAY] });
    const card = await screen.findByTestId('order-order-day');
    expect(within(card).getByText(text.order.tone.child)).toBeOnTheScreen();
    expect(listOrder()).toEqual(['homework', 'reading', 'bath']);
    // The first cannot go up, the last cannot go down.
    expect(within(card).getByRole('button', { name: text.order.up('Fazer a lição') })).toBeDisabled();
    expect(within(card).getByRole('button', { name: text.order.down('Tomar banho') })).toBeDisabled();

    await fireEvent.press(within(card).getByRole('button', { name: text.order.up('Tomar banho') }));
    await fireEvent.press(within(card).getByRole('button', { name: text.order.up('Tomar banho') }));
    expect(within(card).getByLabelText(`${text.order.position(1, 3)}: Tomar banho`)).toBeOnTheScreen();
    expect(announce).toHaveBeenLastCalledWith(text.order.moved('Tomar banho', 1, 3));
    await fireEvent.press(within(card).getByRole('button', { name: text.order.done }));
    expect(fakes.occurrences.setOrder).toHaveBeenCalledWith({ choiceDayId: 'order-day', occurrenceIds: ['bath', 'homework', 'reading'] });

    expect(await screen.findByRole('button', { name: text.order.edit })).toBeOnTheScreen();
    expect(screen.getByText(text.order.saved('Depois da escola'))).toBeOnTheScreen();
    // The day is read again: the list follows the saved order.
    await waitFor(() => expect(listOrder()).toEqual(['bath', 'homework', 'reading']));
  });

  it('already ordered: closed with "Mudar a ordem", which opens it again in the saved order', async () => {
    const ordered = { ...ORDER_DAY, childOrder: ['reading', 'bath', 'homework'], orderedAt: '2026-12-22T12:00:00Z' };
    await openMyDay({ day: [BED, homework(), reading(), bath()], choiceDays: [ordered] });
    await fireEvent.press(await screen.findByRole('button', { name: text.order.edit }));
    const card = screen.getByTestId('order-order-day');
    expect(within(card).getByLabelText(`${text.order.position(1, 3)}: Ler um livro`)).toBeOnTheScreen();
    expect(within(card).getByLabelText(`${text.order.position(3, 3)}: Fazer a lição`)).toBeOnTheScreen();
  });

  it('the "Agora" follows the child\'s order when the tasks share a time', async () => {
    const at9 = { scheduledAt: '2026-12-22T12:00:00Z' };
    const ordered = { ...ORDER_DAY, childOrder: ['bath', 'homework', 'reading'], orderedAt: '2026-12-22T12:00:00Z' };
    await openMyDay({ day: [homework(at9), reading(at9), bath(at9)], choiceDays: [ordered] });
    expect(within(await screen.findByTestId('now-card')).getByText('Tomar banho')).toBeOnTheScreen();
  });

  it('nothing left to do: no order card', async () => {
    await openMyDay({ day: [homework({ status: 'done' }), reading({ status: 'done' })], choiceDays: [ORDER_DAY] });
    await screen.findByTestId('day-progress');
    expect(screen.queryByTestId('order-order-day')).toBeNull();
  });
});
