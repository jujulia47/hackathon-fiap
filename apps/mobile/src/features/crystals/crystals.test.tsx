import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { colors } from '@hackathon/tokens';
import { act, fireEvent, screen, within } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';

import ChildLayout from '@/app/(child)/_layout';
import CrystalsRoute from '@/app/(child)/crystals';
import ChildHomeRoute from '@/app/(child)/home';
import { messages } from '@/messages/pt-BR';
import { fabricStyleProblems } from '@/testing/fabric-styles';
import { fakeCrystalEntry, fakeRepositories, type FakeOptions } from '@/testing/fake-repositories';
import { freezeClock } from '@/testing/freeze-clock';
import { renderApp } from '@/testing/render-app';

const text = messages.crystals;
const ROUTES = {
  '(child)/_layout': ChildLayout,
  '(child)/home': ChildHomeRoute,
  '(child)/crystals': CrystalsRoute,
};

// Luísa's statement, newest first; the clock of the tests is 22/12, 10h in São Paulo.
const REVERSAL = fakeCrystalEntry({
  id: 'reversal',
  kind: 'reversal',
  amount: -25,
  createdAt: '2026-12-22T12:00:00Z', // 9h
  taskTitle: 'Lavar a louça',
  reversesId: 'old-credit',
  linkedId: 'absorbed',
  author: { kind: 'guardian', name: 'Ana' },
});
const ABSORBED = fakeCrystalEntry({
  id: 'absorbed',
  kind: 'family_adjustment',
  amount: 15,
  createdAt: '2026-12-22T12:00:00Z',
  taskTitle: 'Lavar a louça',
  reason: 'ajuste absorvido pela família',
  linkedId: 'reversal',
  author: { kind: 'guardian', name: 'Ana' },
});
const MOVIE = fakeCrystalEntry({
  id: 'movie',
  kind: 'redemption',
  amount: -30,
  createdAt: '2026-12-21T22:00:00Z', // yesterday, 19h
  occurrenceId: null,
  taskTitle: null,
  reason: 'Escolher o filme',
});
const BACKPACK = fakeCrystalEntry({ id: 'backpack', amount: 20, createdAt: '2026-12-18T21:30:00Z', taskTitle: 'Preparar a mochila' });
const STATEMENT = [REVERSAL, ABSORBED, MOVIE, BACKPACK];

async function open(path: string, crystals: FakeOptions['crystals'] = { balance: 35, onTheWay: 20, entries: STATEMENT }) {
  const fakes = fakeRepositories({ userId: 'anonymous-1', crystals });
  await renderApp(ROUTES, fakes.all, path);
  return fakes;
}

const line = (id: string) => screen.getByTestId(`crystal-line-${id}`);
const colorOf = (element: { props: { style?: unknown } }) => (StyleSheet.flatten(element.props.style as never) as { color?: string }).color;

beforeEach(() => freezeClock());

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('the balance in "Meu dia"', () => {
  it('the chip shows the balance; a tap opens "Meus cristais"', async () => {
    await open('/home');
    const chip = await screen.findByRole('button', { name: text.open(35) });
    await fireEvent.press(chip);
    expect(await screen.findByTestId('crystals-screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/crystals');
  });

  it('live: a new credit raises the chip without leaving the screen', async () => {
    const fakes = await open('/home');
    await screen.findByRole('button', { name: text.open(35) });
    await act(async () => fakes.receiveCrystals(fakeCrystalEntry({ id: 'new', amount: 10 })));
    expect(await screen.findByRole('button', { name: text.open(45) })).toBeOnTheScreen();
  });
});

describe('"Meus cristais"', () => {
  it('the balance big, "+20 a caminho" beside it, and what happened in the child\'s words, newest first', async () => {
    await open('/crystals');
    const balance = await screen.findByTestId('crystal-balance');
    expect(within(balance).getByLabelText(messages.ui.crystals(35))).toBeOnTheScreen();
    expect(within(balance).getByLabelText(messages.ui.crystalsPendingLabel(20))).toBeOnTheScreen();
    expect(within(balance).getByText('+20 a caminho')).toBeOnTheScreen();
    expect(within(balance).getByText(text.onTheWayHint)).toBeOnTheScreen();

    // The correction and the family's adjustment are one line: what really left, and why.
    const statement = await screen.findByTestId('crystal-statement');
    expect(within(statement).getAllByLabelText(/./).map((row) => row.props.accessibilityLabel)).toEqual([
      'Ajuste da revisão, menos 10 cristais, Lavar a louça. Sua família cobriu 15, hoje, 9h',
      'Escolher o filme, menos 30 cristais, ontem, 19h',
      'Preparar a mochila, mais 20 cristais, 18/12, 18h30',
    ]);
    expect(within(line('reversal')).getByText('\u221210')).toBeOnTheScreen();
    expect(within(line('backpack')).getByText('+20')).toBeOnTheScreen();
  });

  it('no color of failure for a negative amount: the sign and the icon say it', async () => {
    await open('/crystals');
    await screen.findByTestId('crystal-statement');
    const negative = within(line('movie')).getByText('\u221230');
    const positive = within(line('backpack')).getByText('+20');
    expect(colorOf(negative)).toBe(colors.light['gold-ink']);
    expect(colorOf(negative)).toBe(colorOf(positive));
    expect(fabricStyleProblems(screen.container)).toEqual([]);
  });

  it('empty: "Seus cristais vão aparecer aqui", the balance 0 and nothing on the way', async () => {
    await open('/crystals', { balance: 0, onTheWay: 0, entries: [] });
    expect(await screen.findByText(text.empty.title)).toBeOnTheScreen();
    expect(screen.getByLabelText(messages.ui.crystals(0))).toBeOnTheScreen();
    expect(screen.queryByText(text.onTheWayHint)).toBeNull();
  });

  it('page by page: 20 lines, then "Ver mais" brings the rest and goes away', async () => {
    const entries = Array.from({ length: 25 }, (_, index) =>
      fakeCrystalEntry({ id: `c${index}`, amount: 1, createdAt: new Date(Date.UTC(2026, 11, 22, 12, 59 - index)).toISOString() }),
    );
    const fakes = await open('/crystals', { balance: 25, entries });
    await screen.findByTestId('crystal-statement');
    expect(screen.getAllByTestId(/^crystal-line-/)).toHaveLength(20);
    await fireEvent.press(screen.getByRole('button', { name: text.more }));
    expect(await screen.findByTestId('crystal-line-c24')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^crystal-line-/)).toHaveLength(25);
    expect(screen.queryByRole('button', { name: text.more })).toBeNull();
    expect(fakes.crystals.listCrystalStatement).toHaveBeenLastCalledWith({ childId: 'child-1', before: { createdAt: entries[19]!.createdAt, id: 'c19' } });
  });

  it('live: a new entry shows on top, and the balance follows', async () => {
    const fakes = await open('/crystals');
    await screen.findByTestId('crystal-statement');
    await act(async () => fakes.receiveCrystals(fakeCrystalEntry({ id: 'bed', amount: 10, createdAt: '2026-12-22T12:55:00Z' }), { onTheWay: 0 }));
    expect(await screen.findByTestId('crystal-line-bed')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^crystal-line-/)[0]).toHaveProp('testID', 'crystal-line-bed');
    expect(screen.getByLabelText(messages.ui.crystals(45))).toBeOnTheScreen();
    expect(screen.queryByText('+20 a caminho')).toBeNull();
  });

  it('an error reading: a way to try again, nothing breaks', async () => {
    await open('/crystals', { kind: 'infrastructure', message: 'offline' } as never);
    expect((await screen.findAllByText(text.loadError)).length).toBeGreaterThan(0);
  });
});
