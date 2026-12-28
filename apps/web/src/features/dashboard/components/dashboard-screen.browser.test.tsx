import { ok, type FamilyMember, type OccurrenceListItem, type OccurrenceRange, type RepositoryError, type Result } from '@hackathon/core';
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { messages } from '@/messages/pt-BR';
import { pushedUrls, resetFakeNavigation } from '@/testing/fake-navigation';
import { FakeProviders } from '@/testing/fake-providers';
import {
  FAKE_CHILD,
  FAKE_CONTEXT,
  FAKE_SECOND_CHILD,
  fakeChoiceGroup,
  fakeOccurrence,
  fakeTask,
  type FakeOptions,
} from '@/testing/fake-repositories';
import { DashboardScreen } from './dashboard-screen';

vi.mock('next/navigation', async () => (await import('@/testing/fake-navigation')).fakeNavigation);

const text = messages.dashboard;
const MEMBERS: FamilyMember[] = [
  { kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' },
  FAKE_CHILD,
  FAKE_SECOND_CHILD,
];

function renderScreen(options: FakeOptions = {}) {
  return render(
    <FakeProviders members={MEMBERS} {...options}>
      <DashboardScreen />
    </FakeProviders>,
  );
}

/** A promise the test resolves when it wants: a slow answer from the database. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** One occurrence named after its week ("Semana 2026-11-23"), to see which answer is on the screen. */
const occurrenceOfWeek = (from: string, childId = FAKE_CHILD.id): OccurrenceListItem =>
  fakeOccurrence({
    id: `${from}-${childId}`,
    childId,
    day: from,
    status: 'done',
    task: { title: `Semana ${from} ${childId}`, icon: 'book', category: 'school', stepCount: 0 },
  });

const titleOf = (from: string, childId = FAKE_CHILD.id) => `Semana ${from} ${childId}`;
const button = (name: string) => screen.getByRole('button', { name });
const summaryValue = (label: string) => {
  const term = screen.getByText(label, { selector: 'dt' });
  return term.parentElement?.querySelector('dd')?.textContent;
};

beforeEach(() => {
  // Wednesday 23/12/2026, 12:00 in São Paulo: the current week is 21 to 27 December.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-23T15:00:00Z'));
  resetFakeNavigation('/dashboard');
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DashboardScreen: the week', () => {
  it('summary with labels, "Hoje" in words, recorded days up to today and the plan after it', async () => {
    renderScreen({
      occurrences: [
        fakeOccurrence({ id: 'a', day: '2026-12-21', status: 'done' }),
        fakeOccurrence({ id: 'b', day: '2026-12-22', status: 'not_done' }),
        fakeOccurrence({ id: 'c', day: '2026-12-23', status: 'awaiting_confirmation', scheduledAt: '2026-12-23T23:00:00Z' }),
        fakeOccurrence({ id: 'd', day: '2026-12-23', status: 'canceled' }),
      ],
      tasks: [fakeTask(), fakeTask({ id: 'paused', title: 'Pausada', status: 'paused' })],
    });

    expect(await screen.findByRole('heading', { level: 1, name: text.greeting('Ana Souza') })).toBeVisible();
    expect(await screen.findByRole('heading', { level: 2, name: '21 a 27 de dezembro' })).toBeVisible();
    // The week's title shows while the week still loads: wait for the summary itself.
    expect(await screen.findByText(text.summary.done, { selector: 'dt' })).toBeVisible();
    expect(summaryValue(text.summary.done)).toBe('1');
    expect(summaryValue(text.summary.awaitingConfirmation)).toBe('1');
    expect(summaryValue(text.summary.pending)).toBe('0');
    expect(summaryValue(text.summary.notDone)).toBe('1');
    expect(screen.getByRole('link', { name: text.seeConfirmations })).toHaveAttribute('href', '/confirmations');

    const today = screen.getByRole('region', { name: 'Qua, 23/12 Hoje' });
    // 23:00 UTC is 20:00 in São Paulo; the canceled one is left out.
    expect(within(today).getByText('20:00')).toBeVisible();
    expect(within(today).getByText(messages.occurrenceStatus.awaiting_confirmation)).toBeVisible();
    expect(within(today).queryByText(messages.occurrenceStatus.canceled)).toBeNull();

    // Future days: the active task planned; the paused one, not.
    const thursday = screen.getByRole('region', { name: 'Qui, 24/12' });
    expect(within(thursday).getByText(text.planned)).toBeVisible();
    expect(within(thursday).queryByText('Pausada')).toBeNull();
    expect(screen.getAllByText(text.planned)).toHaveLength(4);
  });

  it('a day without anything says so', async () => {
    resetFakeNavigation('/dashboard?week=2026-11-30');
    renderScreen();
    const monday = await screen.findByRole('region', { name: 'Seg, 30/11' });
    expect(within(monday).getByText(text.emptyDay)).toBeVisible();
  });

  it('the buttons put the week in the URL; "Esta semana" takes it out', async () => {
    resetFakeNavigation('/dashboard?child=child-1');
    renderScreen();
    await userEvent.click(await screen.findByRole('button', { name: text.nextWeek }));
    expect(pushedUrls.at(-1)).toBe('/dashboard?child=child-1&week=2026-12-28');
    expect(await screen.findByRole('heading', { level: 2, name: '28 de dezembro de 2026 a 3 de janeiro de 2027' })).toBeVisible();
    await userEvent.click(button(text.thisWeek));
    expect(pushedUrls.at(-1)).toBe('/dashboard?child=child-1');
  });
});

describe('DashboardScreen: fast switches never show an older answer', () => {
  it('weeks: a slow answer and then a fast one; only the last week shows', async () => {
    const slow = deferred<Result<OccurrenceListItem[], RepositoryError>>();
    const listOccurrences = ({ from, childIds }: OccurrenceRange) => {
      // The week before is slow; every other week answers at once.
      if (from === '2026-11-23') return slow.promise;
      return Promise.resolve(ok(childIds.map((childId) => occurrenceOfWeek(from, childId))));
    };
    resetFakeNavigation('/dashboard?child=child-1&week=2026-11-30');
    renderScreen({ listOccurrences });
    expect(await screen.findByText(titleOf('2026-11-30'))).toBeVisible();

    await userEvent.click(button(text.previousWeek));
    // The slow week is loading: the screen does not keep showing the week it left.
    expect(await screen.findByRole('heading', { level: 2, name: '23 a 29 de novembro' })).toBeVisible();
    expect(screen.getByText(text.weekLoading)).toBeInTheDocument();
    expect(screen.queryByText(titleOf('2026-11-30'))).toBeNull();

    await userEvent.click(button(text.previousWeek));
    expect(await screen.findByText(titleOf('2026-11-16'))).toBeVisible();

    // The slow answer arrives last, and lands only in its own week's cache.
    slow.resolve(ok([occurrenceOfWeek('2026-11-23')]));
    await slow.promise;
    await new Promise((done) => setTimeout(done, 50));
    expect(screen.getByRole('heading', { level: 2, name: '16 a 22 de novembro' })).toBeVisible();
    expect(screen.getByText(titleOf('2026-11-16'))).toBeVisible();
    expect(screen.queryByText(titleOf('2026-11-23'))).toBeNull();

    // Going back to that week now shows its answer, from the cache.
    await userEvent.click(button(text.nextWeek));
    expect(await screen.findByText(titleOf('2026-11-23'))).toBeVisible();
  });

  it('children: a slow child and then a fast one; only the last child shows', async () => {
    const slow = deferred<Result<OccurrenceListItem[], RepositoryError>>();
    const listOccurrences = ({ from, childIds }: OccurrenceRange) => {
      if (childIds.length === 1 && childIds[0] === FAKE_CHILD.id) return slow.promise;
      return Promise.resolve(ok(childIds.map((childId) => occurrenceOfWeek(from, childId))));
    };
    resetFakeNavigation('/dashboard?week=2026-11-30');
    renderScreen({ listOccurrences });
    expect(await screen.findByText(titleOf('2026-11-30', FAKE_SECOND_CHILD.id))).toBeVisible();

    await userEvent.click(screen.getByRole('tab', { name: FAKE_CHILD.displayName }));
    expect(await screen.findByText(text.weekLoading)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: FAKE_SECOND_CHILD.displayName }));
    expect(await screen.findByText(titleOf('2026-11-30', FAKE_SECOND_CHILD.id))).toBeVisible();

    slow.resolve(ok([occurrenceOfWeek('2026-11-30', FAKE_CHILD.id)]));
    await slow.promise;
    await new Promise((done) => setTimeout(done, 50));
    expect(screen.getByRole('tab', { name: FAKE_SECOND_CHILD.displayName })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByText(titleOf('2026-11-30', FAKE_CHILD.id))).toBeNull();
  });
});

describe('DashboardScreen: correcting an approval (B4-3)', () => {
  // Now is 23/12 12:00 in São Paulo (15:00Z).
  const approvedTwoHoursAgo = fakeOccurrence({
    id: 'fresh',
    day: '2026-12-23',
    status: 'done',
    doneAt: '2026-12-23T12:50:00Z',
    approvedAt: '2026-12-23T13:00:00Z',
    task: { title: 'Arrumar a mochila', icon: 'backpack', category: 'school', stepCount: 0 },
  });
  const approvedTwoDaysAgo = fakeOccurrence({
    id: 'old',
    day: '2026-12-21',
    status: 'done',
    doneAt: '2026-12-21T12:00:00Z',
    approvedAt: '2026-12-21T12:30:00Z',
    task: { title: 'Ler 10 minutos', icon: 'book', category: 'school', stepCount: 0 },
  });
  const correctButton = (title: string) => screen.queryByRole('button', { name: new RegExp(`^${messages.correction.correct}\\s?${title}$`) });

  it('"Corrigir" only inside the 24h window, with the time left; not for one done without a date', async () => {
    renderScreen({ occurrences: [approvedTwoHoursAgo, approvedTwoDaysAgo, fakeOccurrence({ id: 'no-date', day: '2026-12-22', status: 'done' })] });
    await vi.waitFor(() => expect(correctButton('Arrumar a mochila')).not.toBeNull());
    expect(screen.getByText(messages.correction.timeLeft(22 * 60))).toBeVisible();
    expect(correctButton('Ler 10 minutos')).toBeNull();
    expect(screen.getAllByRole('button', { name: new RegExp(`^${messages.correction.correct}`) })).toHaveLength(1);
  });

  it('corrects: the dialog explains the split, the Toast says the result and the entry is back in review', async () => {
    const calls: unknown[] = [];
    renderScreen({
      occurrences: [approvedTwoHoursAgo],
      correctionPreview: { credit: 10, balance: 4 },
      onCall: (method, input) => calls.push({ method, input }),
    });
    await userEvent.click(await vi.waitFor(() => correctButton('Arrumar a mochila') ?? Promise.reject(new Error('no button'))));
    const dialog = await screen.findByRole('dialog', { name: messages.correction.title });
    await within(dialog).findByText(messages.correction.preview.partial(4, 6, 'Luísa'));
    await userEvent.type(within(dialog).getByRole('textbox', { name: messages.correction.noteLabel }), 'Faltou o estojo.');
    await userEvent.click(within(dialog).getByRole('button', { name: messages.correction.submit }));

    await screen.findByText(messages.correction.done.partial('Arrumar a mochila', 'Luísa', 4, 6));
    expect(calls).toEqual([{ method: 'correctOccurrence', input: { occurrenceId: 'fresh', note: 'Faltou o estojo.' } }]);
    await vi.waitFor(() => expect(correctButton('Arrumar a mochila')).toBeNull());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement?.id).toBe('week-entry-fresh');
  });

  it('someone else corrected first: the Toast says who, and nothing breaks', async () => {
    renderScreen({
      occurrences: [approvedTwoHoursAgo],
      alreadyCorrected: { fresh: { correctedBy: 'g2', correctedByName: 'Bruno', correctedAt: '2026-12-23T14:30:00Z', note: 'Faltou o estojo.' } },
    });
    await userEvent.click(await vi.waitFor(() => correctButton('Arrumar a mochila') ?? Promise.reject(new Error('no button'))));
    const dialog = await screen.findByRole('dialog', { name: messages.correction.title });
    await userEvent.type(within(dialog).getByRole('textbox', { name: messages.correction.noteLabel }), 'Refazer.');
    await userEvent.click(within(dialog).getByRole('button', { name: messages.correction.submit }));
    await screen.findByText(messages.correction.alreadyBy('Bruno', messages.confirmations.clock(11, 30)));
  });
});

describe('DashboardScreen: "Mudar horário de hoje" (B4-5)', () => {
  // Now is 23/12 12:00 in São Paulo (15:00Z).
  const backpack = { title: 'Arrumar a mochila', icon: 'backpack', category: 'school', stepCount: 0 } as const;
  const todayTodo = fakeOccurrence({ id: 'today-todo', day: '2026-12-23', scheduledAt: '2026-12-23T11:00:00Z', task: backpack });
  const todayDone = fakeOccurrence({ id: 'today-done', day: '2026-12-23', status: 'done', task: { ...backpack, title: 'Ler 10 minutos' } });
  const yesterday = fakeOccurrence({ id: 'yesterday', day: '2026-12-22', status: 'paused', task: { ...backpack, title: 'Regar a planta' } });
  const moveButton = (title: string) =>
    screen.queryByRole('button', { name: new RegExp(`^${messages.reschedule.action}\\s?${title}$`) });

  it("only on today's entries to do or paused; the guardian picks a suggestion and the entry shows the tag", async () => {
    const calls: unknown[] = [];
    renderScreen({ occurrences: [todayTodo, todayDone, yesterday], onCall: (method, input) => calls.push({ method, input }) });
    const move = await vi.waitFor(() => moveButton('Arrumar a mochila') ?? Promise.reject(new Error('no button')));
    expect(moveButton('Ler 10 minutos')).toBeNull();
    expect(moveButton('Regar a planta')).toBeNull();

    await userEvent.click(move);
    const dialog = await screen.findByRole('dialog', { name: messages.reschedule.title });
    expect(dialog).toHaveAccessibleDescription(messages.reschedule.description('Arrumar a mochila', 'Luísa', '08:00'));
    // At noon: after dinner, never after lunch.
    expect(within(dialog).getByRole('radio', { name: messages.reschedule.option(messages.reschedule.suggestions.after_dinner, '20:30') })).toBeInTheDocument();
    expect(within(dialog).queryByRole('radio', { name: new RegExp(messages.reschedule.suggestions.after_lunch) })).toBeNull();
    await userEvent.click(within(dialog).getByText(messages.reschedule.option(messages.reschedule.suggestions.in_60, '13:00')));
    await userEvent.click(within(dialog).getByRole('button', { name: messages.reschedule.submit }));

    await screen.findByText(messages.reschedule.done('Arrumar a mochila', 'Luísa', '13:00'));
    expect(calls).toContainEqual({ method: 'postponeOccurrence', input: { occurrenceId: 'today-todo', newTime: '2026-12-23T16:00:00.000Z' } });
    await screen.findByText(messages.reschedule.postponedTo('13:00'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('DashboardScreen: choice groups (B4-4)', () => {
  const group = fakeChoiceGroup({ title: 'Sábado em casa' });
  const option = (id: string, title: string, position: number, changes: Partial<OccurrenceListItem> = {}) =>
    fakeOccurrence({
      id,
      taskId: `option-${position + 1}`,
      day: '2026-12-23',
      task: { title, icon: 'plant', category: 'home', stepCount: 0, choiceGroupId: 'group-1', choicePosition: position },
      ...changes,
    });
  const choiceDay = (changes = {}) => ({
    id: 'day-1',
    groupId: 'group-1',
    childId: FAKE_CHILD.id,
    day: '2026-12-23',
    chosenOccurrenceId: null,
    chosenAt: null,
    childOrder: null,
    orderedAt: null,
    closedAt: null,
    version: 1,
    group: { kind: 'one_of_three' as const, title: 'Sábado em casa' },
    ...changes,
  });

  it('before the choice: one item with its options, "Ainda não escolheu", counted once', async () => {
    renderScreen({
      occurrences: [option('plants', 'Regar as plantas', 0), option('table', 'Pôr a mesa', 1)],
      choiceGroups: [group],
      choiceDays: [choiceDay()],
    });
    const title = await screen.findByText('Sábado em casa');
    const item = title.closest('li')!;
    expect(within(item).getByText(messages.choiceGroups.board.waiting)).toBeVisible();
    expect(within(item).getByText(/Regar as plantas/)).toBeVisible();
    expect(within(item).getByText(/Pôr a mesa/)).toBeVisible();
    expect(summaryValue(text.summary.pending)).toBe('1');
  });

  it('after the choice: the chosen one only, with "Escolheu …"', async () => {
    renderScreen({
      occurrences: [
        option('plants', 'Regar as plantas', 0, { status: 'canceled', canceledReason: 'not_chosen' }),
        option('table', 'Pôr a mesa', 1),
      ],
      choiceGroups: [group],
      choiceDays: [choiceDay({ chosenOccurrenceId: 'table', chosenAt: '2026-12-23T13:00:00Z' })],
    });
    const item = (await screen.findByText('Sábado em casa')).closest('li')!;
    expect(within(item).getByText(messages.choiceGroups.board.chose('Pôr a mesa'))).toBeVisible();
    expect(within(item).queryByText(/Regar as plantas/)).toBeNull();
  });
});
