import { ruleError, type FamilyMember } from '@hackathon/core';
import { render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { messages } from '@/messages/pt-BR';
import { pushedUrls, resetFakeNavigation } from '@/testing/fake-navigation';
import { FakeProviders } from '@/testing/fake-providers';
import {
  FAKE_CHILD,
  FAKE_CONTEXT,
  FAKE_SECOND_CHILD,
  fakeOccurrence,
  fakeTask,
  type FakeOptions,
} from '@/testing/fake-repositories';
import { TasksScreen } from './tasks-screen';

vi.mock('next/navigation', async () => (await import('@/testing/fake-navigation')).fakeNavigation);

const text = messages.tasks;

const MEMBERS: FamilyMember[] = [
  { kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' },
  FAKE_CHILD,
  FAKE_SECOND_CHILD,
];

const BIA_TASK = fakeTask();
const CAIO_TASK = fakeTask({
  id: 'task-2',
  childId: FAKE_SECOND_CHILD.id,
  title: 'Regar as plantas',
  icon: 'plant',
  category: 'home',
  needsConfirmation: false,
  crystals: 1,
  daysOfWeek: [6, 0],
  timeOfDay: '10:00',
  child: { displayName: FAKE_SECOND_CHILD.displayName, avatarColor: FAKE_SECOND_CHILD.avatarColor },
  primarySkill: { id: 'skill-home', key: 'home', name: 'Casa e família' },
});

function renderScreen(options: FakeOptions = {}) {
  return render(
    <FakeProviders members={MEMBERS} tasks={[BIA_TASK, CAIO_TASK]} {...options}>
      <TasksScreen />
    </FakeProviders>,
  );
}

const cards = () => screen.getAllByRole('listitem');
const card = async (title: string) => (await screen.findByRole('heading', { level: 2, name: title })).closest('li') as HTMLElement;

beforeEach(() => resetFakeNavigation('/tasks'));

describe('TasksScreen', () => {
  it('"Todos" lists every child\'s tasks by time, with schedule, badges, crystals and the child', async () => {
    renderScreen();
    const joao = await card('Regar as plantas');
    expect(cards().map((item) => within(item).getByRole('heading').textContent)).toEqual(['Regar as plantas', 'Arrumar a mochila']);
    expect(joao).toHaveTextContent('Fins de semana às 10:00');
    expect(joao).toHaveTextContent(text.categories.home);
    expect(joao).toHaveTextContent('Casa e família');
    expect(joao).toHaveTextContent(text.withoutConfirmation);
    expect(joao).toHaveTextContent('1 cristal');
    expect(joao).toHaveTextContent(`${text.childLabel} João Souza`);
    const luisa = await card('Arrumar a mochila');
    expect(luisa).toHaveTextContent('Todos os dias às 20:00');
    expect(luisa).toHaveTextContent(text.withConfirmation);
    expect(within(luisa).getByRole('link', { name: text.editTask('Arrumar a mochila') })).toHaveAttribute('href', '/tasks/task-1');
    expect(screen.getByText(text.count(2))).toBeVisible();
  });

  it('a child\'s tab goes to the URL and shows only that child\'s tasks, without the child line', async () => {
    renderScreen();
    await card('Arrumar a mochila');
    await userEvent.click(screen.getByRole('tab', { name: 'João Souza' }));
    expect(pushedUrls).toEqual([`/tasks?child=${FAKE_SECOND_CHILD.id}`]);
    expect(screen.getByRole('tab', { name: 'João Souza' })).toHaveAttribute('aria-selected', 'true');
    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(cards()[0]).toHaveTextContent('Regar as plantas');
    expect(cards()[0]).not.toHaveTextContent(text.childLabel);
    expect(screen.getByRole('link', { name: text.newTask })).toHaveAttribute('href', `/tasks/new?child=${FAKE_SECOND_CHILD.id}`);
  });

  it('reads the filters from the URL and writes the category filter back to it', async () => {
    resetFakeNavigation(`/tasks?child=${FAKE_CHILD.id}&category=home`);
    renderScreen();
    // Luísa has no "Casa" task: the empty state with the create action.
    expect(await screen.findByRole('heading', { name: text.emptyTitle })).toBeVisible();
    expect(screen.getByRole('link', { name: text.createTask })).toHaveAttribute('href', `/tasks/new?child=${FAKE_CHILD.id}`);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: text.category }), text.categories.school);
    expect(pushedUrls.at(-1)).toBe(`/tasks?child=${FAKE_CHILD.id}&category=school`);
    expect(await card('Arrumar a mochila')).toBeVisible();
  });

  it('pauses with the version read, then offers to resume', async () => {
    const onCall = vi.fn();
    renderScreen({ onCall });
    const luisa = await card('Arrumar a mochila');
    await userEvent.click(within(luisa).getByRole('button', { name: text.pauseTask('Arrumar a mochila') }));
    expect(onCall).toHaveBeenCalledWith('setTaskStatus', { taskId: 'task-1', status: 'paused', expectedVersion: 1 });
    expect(await screen.findByText(text.pausedToast)).toBeVisible();
    const resume = await within(luisa).findByRole('button', { name: text.resumeTask('Arrumar a mochila') });
    expect(luisa).toHaveTextContent(text.paused);
    await userEvent.click(resume);
    expect(onCall).toHaveBeenLastCalledWith('setTaskStatus', { taskId: 'task-1', status: 'active', expectedVersion: 2 });
  });

  it('cancels after the destructive confirmation; the task leaves the list and the focus goes to the count', async () => {
    renderScreen();
    const luisa = await card('Arrumar a mochila');
    await userEvent.click(within(luisa).getByRole('button', { name: text.cancelTask('Arrumar a mochila') }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAccessibleName(text.cancelTitle('Arrumar a mochila'));
    expect(dialog).toHaveTextContent(text.cancelDescription);
    await userEvent.click(within(dialog).getByRole('button', { name: text.confirmCancel }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(await screen.findByText(text.canceledToast)).toBeVisible();
    await waitFor(() => expect(screen.getByText(text.count(1))).toHaveFocus());
  });

  it('a version conflict shows who changed the task, inside the confirmation', async () => {
    const conflict = ruleError('version_conflict', {
      currentVersion: 2,
      updatedBy: 'guardian-2',
      updatedByName: 'Bruno Souza',
      updatedAt: '2026-12-22T13:05:00.000Z',
    });
    renderScreen({ mutations: { error: conflict } });
    const luisa = await card('Arrumar a mochila');
    await userEvent.click(within(luisa).getByRole('button', { name: text.cancelTask('Arrumar a mochila') }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: text.confirmCancel }));
    const alert = await within(screen.getByRole('dialog')).findByRole('alert');
    expect(alert).toHaveTextContent(`${messages.errors.versionConflictBy('Bruno Souza', '10:05')} ${text.reloaded}`);
  });

  it('a version conflict on pause shows the message above the list', async () => {
    const conflict = ruleError('version_conflict', {
      currentVersion: 2,
      updatedBy: 'guardian-2',
      updatedByName: 'Bruno Souza',
      updatedAt: '2026-12-22T13:05:00.000Z',
    });
    renderScreen({ mutations: { error: conflict } });
    const luisa = await card('Arrumar a mochila');
    await userEvent.click(within(luisa).getByRole('button', { name: text.pauseTask('Arrumar a mochila') }));
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.some((alert) => alert.textContent?.includes('Bruno Souza mudou esta tarefa às 10:05'))).toBe(true);
  });

  it('a family without children: the empty state with the link to add one, and no "Nova tarefa"', async () => {
    renderScreen({ members: [MEMBERS[0]!] });
    expect(await screen.findByRole('heading', { name: text.noChildrenTitle })).toBeVisible();
    expect(screen.getByRole('link', { name: text.addChild })).toHaveAttribute('href', '/children/new');
    expect(screen.queryByRole('link', { name: text.newTask })).toBeNull();
  });

  it('the canceled situation lists canceled tasks without actions', async () => {
    resetFakeNavigation('/tasks?status=canceled');
    renderScreen({ tasks: [fakeTask({ status: 'canceled' }), CAIO_TASK] });
    const luisa = await card('Arrumar a mochila');
    expect(cards()).toHaveLength(1);
    expect(luisa).toHaveTextContent(text.canceled);
    expect(within(luisa).queryByRole('button')).toBeNull();
    expect(within(luisa).queryByRole('link')).toBeNull();
  });
});

describe('TasksScreen: "Mudar horário de hoje" (B4-5)', () => {
  beforeEach(() => {
    // Wednesday 23/12/2026, 12:00 in São Paulo.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-23T15:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("a task with today's occurrence to do: the button opens the dialog, with no limit; the card shows the new time", async () => {
    const calls: unknown[] = [];
    const today = fakeOccurrence({ id: 'bia-today', taskId: BIA_TASK.id, day: '2026-12-23', scheduledAt: '2026-12-23T11:00:00Z', childPostponeCount: 1 });
    renderScreen({ occurrences: [today], onCall: (method, input) => calls.push({ method, input }) });
    const bia = await card(BIA_TASK.title);
    const move = await within(bia).findByRole('button', { name: messages.reschedule.actionFor(BIA_TASK.title) });
    // Caio's task has no occurrence today: no button.
    expect(within(await card('Regar as plantas')).queryByRole('button', { name: messages.reschedule.actionFor('Regar as plantas') })).toBeNull();

    await userEvent.click(move);
    const dialog = await screen.findByRole('dialog', { name: messages.reschedule.title });
    await userEvent.click(within(dialog).getByText(messages.reschedule.other));
    await userEvent.fill(within(dialog).getByLabelText(messages.reschedule.otherLabel), '18:00');
    await userEvent.click(within(dialog).getByRole('button', { name: messages.reschedule.submit }));

    await screen.findByText(messages.reschedule.done(BIA_TASK.title, 'Luísa', '18:00'));
    expect(calls).toContainEqual({ method: 'postponeOccurrence', input: { occurrenceId: 'bia-today', newTime: '2026-12-23T21:00:00.000Z' } });
    await waitFor(() => expect(within(bia).getByText(messages.reschedule.postponedTo('18:00'))).toBeVisible());
  });
});
