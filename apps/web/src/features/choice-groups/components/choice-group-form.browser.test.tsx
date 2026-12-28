import type { FamilyMember, SaveChoiceGroupInput } from '@hackathon/core';
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { NewTaskScreen } from '@/features/tasks/components/new-task-screen';
import { TasksScreen } from '@/features/tasks/components/tasks-screen';
import { messages } from '@/messages/pt-BR';
import { pushedUrls, resetFakeNavigation } from '@/testing/fake-navigation';
import { FakeProviders } from '@/testing/fake-providers';
import { FAKE_CHILD, FAKE_CONTEXT, fakeChoiceGroup, fakeTask, type FakeOptions } from '@/testing/fake-repositories';

vi.mock('next/navigation', async () => (await import('@/testing/fake-navigation')).fakeNavigation);

const text = messages.choiceGroups;
const MEMBERS: FamilyMember[] = [{ kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' }, FAKE_CHILD];
const EXISTING = fakeTask({ id: 'towels', title: 'Dobrar as toalhas', category: 'home', icon: 'shirt', crystals: 4 });

function renderNew(options: FakeOptions = {}) {
  return render(
    <FakeProviders members={MEMBERS} tasks={[EXISTING]} {...options}>
      <NewTaskScreen />
    </FakeProviders>,
  );
}

async function openGroupForm() {
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${text.startTitle} `) }));
  return screen.findByRole('textbox', { name: new RegExp(text.title) });
}

beforeEach(() => resetFakeNavigation(`/tasks/new?child=${FAKE_CHILD.id}`));

describe('ChoiceGroupForm: creating', () => {
  it('"Grupo de escolha" in Nova tarefa: each kind explained; an empty form says what to fix', async () => {
    renderNew();
    await openGroupForm();
    expect(screen.getByRole('heading', { level: 2, name: text.newTitle })).toHaveFocus();
    expect(screen.getByRole('radio', { name: new RegExp(text.kinds.order.label) })).toHaveAccessibleDescription(text.kinds.order.description);
    expect(screen.getByRole('radio', { name: new RegExp(text.kinds.one_of_three.label) })).toHaveAccessibleDescription(
      text.kinds.one_of_three.description,
    );

    await userEvent.click(screen.getByRole('button', { name: text.create }));
    const summary = await screen.findByRole('alert');
    for (const message of [text.errors.kind_required, text.errors.title_required, text.errors.days_required, text.errors.time_required, text.errors.too_few_options(2)]) {
      expect(within(summary).getByText(message)).toBeVisible();
    }
  });

  it('creates a one_of_three with an existing task and one from the catalog, in the chosen order', async () => {
    const calls: { method: string; input: unknown }[] = [];
    renderNew({ onCall: (method, input) => calls.push({ method, input }) });
    const title = await openGroupForm();
    await userEvent.click(screen.getByRole('radio', { name: new RegExp(text.kinds.one_of_three.label) }));
    await userEvent.type(title, 'Ajudar em casa');
    await userEvent.click(screen.getByRole('checkbox', { name: messages.taskForm.dayNames[6] }));
    await userEvent.fill(screen.getByLabelText(messages.taskForm.timeOfDay), '10:00');

    await userEvent.selectOptions(screen.getByRole('combobox', { name: text.options.existingLabel }), 'towels');
    await userEvent.click(screen.getByRole('button', { name: text.options.addExisting }));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: text.options.catalogLabel }), 'waterPlant');
    await userEvent.click(screen.getByRole('button', { name: text.options.addCatalog }));
    expect(screen.getAllByRole('status').some((region) => region.textContent === text.options.added('Regar a planta', 2))).toBe(true);

    // "Subir" puts the plant first; the focus stays on its row.
    await userEvent.click(screen.getByRole('button', { name: text.options.moveUp('Regar a planta') }));
    const items = within(screen.getByRole('group', { name: text.options.legend })).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Regar a planta');
    expect(screen.getByRole('button', { name: text.options.moveDown('Regar a planta') })).toHaveFocus();

    await userEvent.click(screen.getByRole('button', { name: text.create }));
    await vi.waitFor(() => expect(calls.some((call) => call.method === 'saveChoiceGroup')).toBe(true));
    const { group } = calls.find((call) => call.method === 'saveChoiceGroup')!.input as { group: SaveChoiceGroupInput };
    expect(group).toMatchObject({ childId: FAKE_CHILD.id, kind: 'one_of_three', title: 'Ajudar em casa', daysOfWeek: [6], timeOfDay: '10:00' });
    expect(group.options[0]).toMatchObject({ task: { title: 'Regar a planta', icon: 'plant', category: 'home', crystals: 5 } });
    expect(group.options[1]).toEqual({ taskId: 'towels' });
    await screen.findByText(text.created);
    expect(pushedUrls.at(-1)).toBe(`/tasks?child=${FAKE_CHILD.id}`);
  });

  it('3 options at most: the add controls give way to a note', async () => {
    renderNew();
    await openGroupForm();
    for (const key of ['waterPlant', 'setTable', 'makeBed']) {
      await userEvent.selectOptions(screen.getByRole('combobox', { name: text.options.catalogLabel }), key);
      await userEvent.click(screen.getByRole('button', { name: text.options.addCatalog }));
    }
    expect(screen.getByText(text.options.full(3))).toBeVisible();
    expect(screen.queryByRole('combobox', { name: text.options.catalogLabel })).toBeNull();
  });

  it('an error of the call shows in the summary, with the form kept', async () => {
    renderNew({ mutations: { error: { kind: 'rule', code: 'invalid_input' } } });
    const title = await openGroupForm();
    await userEvent.click(screen.getByRole('radio', { name: new RegExp(text.kinds.order.label) }));
    await userEvent.type(title, 'Depois da escola');
    await userEvent.click(screen.getByRole('checkbox', { name: messages.taskForm.dayNames[1] }));
    await userEvent.fill(screen.getByLabelText(messages.taskForm.timeOfDay), '17:00');
    for (const key of ['waterPlant', 'setTable']) {
      await userEvent.selectOptions(screen.getByRole('combobox', { name: text.options.catalogLabel }), key);
      await userEvent.click(screen.getByRole('button', { name: text.options.addCatalog }));
    }
    await userEvent.click(screen.getByRole('button', { name: text.create }));
    expect(await screen.findByRole('alert')).toHaveTextContent(messages.errors.rule.invalid_input);
    expect(title).toHaveValue('Depois da escola');
  });
});

describe('TasksScreen: a group is one item', () => {
  const options = [
    fakeTask({ id: 'option-1', title: 'Regar as plantas', category: 'home', choiceGroupId: 'group-1', timeOfDay: '10:00' }),
    fakeTask({ id: 'option-2', title: 'Pôr a mesa', category: 'family', choiceGroupId: 'group-1', timeOfDay: '10:00' }),
  ];

  it('shows the group with its tasks (not each task alone), and removes it after confirming', async () => {
    resetFakeNavigation(`/tasks?child=${FAKE_CHILD.id}`);
    const calls: string[] = [];
    render(
      <FakeProviders members={MEMBERS} tasks={[...options, fakeTask({ id: 'alone', title: 'Escovar os dentes' })]} choiceGroups={[fakeChoiceGroup()]} onCall={(method) => calls.push(method)}>
        <TasksScreen />
      </FakeProviders>,
    );
    await screen.findByRole('heading', { name: 'Ajudar em casa' });
    const tasks = within(screen.getByRole('list', { name: text.card.optionsLabel }));
    expect(tasks.getAllByRole('listitem').map((item) => item.textContent)).toEqual([expect.stringContaining('Regar as plantas'), expect.stringContaining('Pôr a mesa')]);
    expect(screen.queryByRole('heading', { name: /Regar as plantas/ })).toBeNull();
    expect(screen.getByRole('heading', { name: /Escovar os dentes/ })).toBeVisible();
    expect(screen.getByRole('link', { name: text.card.editGroup('Ajudar em casa') })).toHaveAttribute('href', '/tasks/groups/group-1');

    await userEvent.click(screen.getByRole('button', { name: text.card.removeGroup('Ajudar em casa') }));
    const dialog = await screen.findByRole('dialog', { name: text.removeTitle('Ajudar em casa') });
    expect(dialog).toHaveAccessibleDescription(text.removeDescription);
    await userEvent.click(within(dialog).getByRole('button', { name: text.confirmRemove }));
    await screen.findByText(text.removedToast);
    expect(calls).toContain('removeChoiceGroup');
    await vi.waitFor(() => expect(screen.queryByRole('heading', { name: 'Ajudar em casa' })).toBeNull());
  });
});
