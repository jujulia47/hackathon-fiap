import { ruleError, type FamilyMember } from '@hackathon/core';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { messages } from '@/messages/pt-BR';
import { pushedUrls, replacedUrls, resetFakeNavigation } from '@/testing/fake-navigation';
import { FakeProviders } from '@/testing/fake-providers';
import {
  FAKE_CHILD,
  FAKE_CONTEXT,
  FAKE_SECOND_CHILD,
  fakeTaskDetail,
  type FakeOptions,
} from '@/testing/fake-repositories';
import { newTaskState, taskStateOf } from '@/features/tasks/lib/task-form-state';
import { TaskForm } from './task-form';

vi.mock('next/navigation', async () => (await import('@/testing/fake-navigation')).fakeNavigation);

const text = messages.taskForm;
const CHILDREN = [FAKE_CHILD, FAKE_SECOND_CHILD];
const MEMBERS: FamilyMember[] = [
  { kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' },
  ...CHILDREN,
];

function renderNew(options: FakeOptions = {}, childId: string | null = FAKE_CHILD.id) {
  return render(
    <FakeProviders members={MEMBERS} {...options}>
      <TaskForm familyChildren={CHILDREN} initial={newTaskState(childId)} timeZone="America/Sao_Paulo" />
    </FakeProviders>,
  );
}

const field = (name: string) => screen.getByRole('textbox', { name });
const button = (name: string) => screen.getByRole('button', { name });

async function fillValidTask() {
  await userEvent.type(field(text.title), '  Arrumar   a mochila ');
  await userEvent.click(screen.getByRole('radio', { name: text.iconNames.backpack }));
  await userEvent.click(screen.getByRole('radio', { name: messages.tasks.categories.school }));
  await userEvent.click(button(text.shortcutNames.weekdays));
}

beforeEach(() => resetFakeNavigation('/tasks/new'));

describe('TaskForm: steps', () => {
  it('adding focuses the new field; the counter follows', async () => {
    renderNew();
    expect(screen.getByText(text.stepsCount(0, 10))).toBeVisible();
    await userEvent.click(button(text.addStep));
    expect(field(text.step(1))).toHaveFocus();
    await userEvent.keyboard('Separar os cadernos');
    await userEvent.click(button(text.addStep));
    expect(field(text.step(2))).toHaveFocus();
    expect(screen.getByText(text.stepsCount(2, 10))).toBeVisible();
  });

  it('moving down and up keeps the focus on the pressed button, or the other one at an end', async () => {
    renderNew();
    for (const step of ['A', 'B', 'C']) {
      await userEvent.click(button(text.addStep));
      await userEvent.keyboard(step);
    }
    await userEvent.click(button(text.moveDown(1)));
    expect([field(text.step(1)), field(text.step(2)), field(text.step(3))].map((input) => (input as HTMLInputElement).value)).toEqual(['B', 'A', 'C']);
    // "A" is now step 2, and its "Descer" still has the focus.
    expect(button(text.moveDown(2))).toHaveFocus();
    await userEvent.click(button(text.moveDown(2)));
    // At the end, "Descer" no longer works: the focus goes to "Subir" of the same step.
    expect((field(text.step(3)) as HTMLInputElement).value).toBe('A');
    expect(button(text.moveUp(3))).toHaveFocus();
    expect(screen.getByText(text.stepMoved(3))).toBeInTheDocument();
  });

  it('removing focuses the neighbor, and "Adicionar etapa" when none is left', async () => {
    renderNew();
    for (const step of ['A', 'B']) {
      await userEvent.click(button(text.addStep));
      await userEvent.keyboard(step);
    }
    await userEvent.click(button(text.removeStep(1)));
    expect((field(text.step(1)) as HTMLInputElement).value).toBe('B');
    expect(field(text.step(1))).toHaveFocus();
    await userEvent.click(button(text.removeStep(1)));
    expect(button(text.addStep)).toHaveFocus();
  });
});

describe('TaskForm: when', () => {
  it('the day shortcuts set the days, show as pressed and the line below describes them', async () => {
    renderNew();
    await userEvent.click(button(text.shortcutNames.weekdays));
    const days = screen.getByRole('group', { name: text.days });
    expect(within(days).getAllByRole('checkbox').map((box) => (box as HTMLInputElement).checked)).toEqual([true, true, true, true, true, false, false]);
    expect(button(text.shortcutNames.weekdays)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Dias úteis às 18:00')).toBeVisible();

    await userEvent.click(within(days).getByRole('checkbox', { name: 'Sexta' }));
    expect(button(text.shortcutNames.weekdays)).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Seg, Ter, Qua e Qui às 18:00')).toBeVisible();

    await userEvent.click(screen.getByRole('radio', { name: text.repeatOptions.once }));
    expect(screen.getByLabelText(text.dueDate)).toBeVisible();
  });
});

describe('TaskForm: sending', () => {
  it('shows every problem next to its field and in the summary, and focuses the first', async () => {
    renderNew({}, null);
    await userEvent.click(button(text.submitCreate));
    const summary = await screen.findByText(messages.ui.errorSummaryTitle);
    const box = summary.closest('[role="alert"]') as HTMLElement;
    for (const message of [text.errors.childRequired, text.errors.titleRequired, text.errors.iconRequired, text.errors.categoryRequired, text.errors.daysRequired]) {
      expect(within(box).getByText(message)).toBeVisible();
    }
    await waitFor(() => expect(screen.getByRole('combobox', { name: text.child })).toHaveFocus());
  });

  it('creates with trimmed texts, then goes to the child\'s tab; a double click sends once', async () => {
    const onCall = vi.fn();
    renderNew({ onCall });
    await fillValidTask();
    await userEvent.click(button(text.addStep));
    await userEvent.keyboard('  Separar   os cadernos ');
    await userEvent.dblClick(button(text.submitCreate));
    await waitFor(() => expect(replacedUrls).toEqual([`/tasks?child=${FAKE_CHILD.id}`]));
    const saves = onCall.mock.calls.filter(([method]) => method === 'saveTask');
    expect(saves).toHaveLength(1);
    expect(saves[0]![1]).toEqual({
      task: expect.objectContaining({ title: 'Arrumar a mochila', steps: ['Separar os cadernos'], daysOfWeek: [1, 2, 3, 4, 5], dueDate: null }),
      expectedVersion: undefined,
    });
    expect(await screen.findByText(text.created)).toBeVisible();
  });

  it('an error of a field the guardian then hides leaves the summary (no link to nowhere)', async () => {
    renderNew();
    await userEvent.click(button(text.submitCreate));
    const box = (await screen.findByText(messages.ui.errorSummaryTitle)).closest('[role="alert"]') as HTMLElement;
    expect(within(box).getByRole('link', { name: text.errors.daysRequired })).toBeVisible();
    // "Uma vez" hides the days: their error goes with them, the others stay.
    await userEvent.click(screen.getByRole('radio', { name: text.repeatOptions.once }));
    expect(within(box).queryByRole('link', { name: text.errors.daysRequired })).not.toBeInTheDocument();
    expect(within(box).getByRole('link', { name: text.errors.titleRequired })).toBeVisible();
  });

  it('a rule error from the database shows in the summary', async () => {
    renderNew({ mutations: { error: ruleError('invalid_input') } });
    await fillValidTask();
    await userEvent.click(button(text.submitCreate));
    expect(await screen.findByText(messages.errors.rule.invalid_input)).toBeVisible();
  });
});

describe('TaskForm: skills', () => {
  it('closed, the category decides; opened, up to 3 with the primary among the checked', async () => {
    const onCall = vi.fn();
    renderNew({ onCall });
    await fillValidTask();
    expect(await screen.findByText(text.skillsByCategory('Escola e estudos'))).toBeVisible();
    await userEvent.click(button(text.skillsToggle));
    const group = screen.getByRole('group', { name: text.skillsLegend(3) });
    expect(within(group).getByRole('checkbox', { name: 'Escola e estudos' })).toBeChecked();
    await userEvent.click(within(group).getByRole('checkbox', { name: 'Organização' }));
    await userEvent.click(within(group).getByRole('checkbox', { name: 'Tempo e rotina' }));
    // At 3, the others wait.
    expect(within(group).getByRole('checkbox', { name: 'Casa e família' })).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: 'Organização' }));
    await userEvent.click(button(text.submitCreate));
    await waitFor(() => expect(onCall).toHaveBeenCalledWith('saveTask', expect.anything()));
    const { task } = onCall.mock.calls.find(([method]) => method === 'saveTask')![1];
    expect(task.skills).toEqual([
      { skillId: 'skill-organization', isPrimary: true },
      { skillId: 'skill-school', isPrimary: false },
      { skillId: 'skill-time', isPrimary: false },
    ]);
  });

  it('with an error inside, the panel stays open: the checkboxes and the message stay on screen', async () => {
    renderNew();
    await fillValidTask();
    await userEvent.click(await screen.findByRole('button', { name: text.skillsToggle }));
    const group = screen.getByRole('group', { name: text.skillsLegend(3) });
    await userEvent.click(within(group).getByRole('checkbox', { name: 'Escola e estudos' }));
    await userEvent.click(button(text.submitCreate));
    expect(await within(group).findByText(text.errors.skillsRequired)).toBeVisible();

    const toggle = button(text.skillsToggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    // aria-disabled: Playwright will not click it, as a person would not; a click by script does nothing.
    expect(toggle).toHaveAttribute('aria-disabled', 'true');
    act(() => toggle.click());
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(group).toBeVisible();
    expect(within(group).getByRole('checkbox', { name: 'Organização' })).toBeVisible();
  });
});

describe('TaskForm: unsaved changes', () => {
  it('"Cancelar" with changes asks first; staying keeps the form, leaving goes to the list', async () => {
    renderNew();
    await userEvent.type(field(text.title), 'Arrumar');
    await userEvent.click(screen.getByRole('link', { name: text.cancel }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAccessibleName(text.leave.title);
    expect(pushedUrls).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: text.leave.stay }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(field(text.title)).toHaveValue('Arrumar');

    await userEvent.click(screen.getByRole('link', { name: text.cancel }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: text.leave.confirm }));
    await waitFor(() => expect(replacedUrls).toEqual([`/tasks?child=${FAKE_CHILD.id}`]));
  });

  it('closing the tab with changes is warned; without changes it is not', async () => {
    renderNew();
    const unload = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(unload()).toBe(false);
    await userEvent.type(field(text.title), 'A');
    await waitFor(() => expect(unload()).toBe(true));
    await userEvent.clear(field(text.title));
    await waitFor(() => expect(unload()).toBe(false));
  });
});

describe('TaskForm: editing', () => {
  const opened = fakeTaskDetail({ version: 1, crystals: 15, timeOfDay: '20:00' });

  function renderEdit(options: FakeOptions, onUseCurrent = vi.fn()) {
    render(
      <FakeProviders members={MEMBERS} {...options}>
        <TaskForm
          familyChildren={CHILDREN}
          task={opened}
          initial={taskStateOf(opened, 'skill-school')}
          timeZone="America/Sao_Paulo"
          onUseCurrent={onUseCurrent}
        />
      </FakeProviders>,
    );
    return onUseCurrent;
  }

  it('the child is shown, not chosen, and the notes about what already happened are there', async () => {
    renderEdit({});
    expect(screen.queryByRole('combobox', { name: text.child })).toBeNull();
    expect(screen.getByText(text.childFixed)).toBeVisible();
    expect(screen.getByText(text.nextTimeNote)).toBeVisible();
    expect(screen.getByText(text.pastUnchanged)).toBeVisible();
    expect(await screen.findByText(text.skillsByCategory('Escola e estudos'))).toBeVisible();
  });

  it('a version conflict shows who changed it and what is different; "Usar a versão atual" hands the current one', async () => {
    const current = fakeTaskDetail({ version: 2, crystals: 20, timeOfDay: '19:30', steps: ['Outra etapa'] });
    const conflict = ruleError('version_conflict', {
      currentVersion: 2,
      updatedBy: 'guardian-2',
      updatedByName: 'Bruno Souza',
      updatedAt: '2026-12-22T13:05:00.000Z',
    });
    const onUseCurrent = renderEdit({ mutations: { error: conflict }, taskDetails: [current] });
    await userEvent.click(button(text.submitSave));
    const panel = await screen.findByText(/Bruno Souza mudou esta tarefa às 10:05/);
    const box = panel.closest('[role="alert"]') as HTMLElement;
    await waitFor(() => expect(box).toHaveFocus());
    expect(within(box).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Etapas mudaram',
      'Horário: 20:00 → 19:30',
      'Cristais: 15 → 20',
    ]);
    await userEvent.click(within(box).getByRole('button', { name: text.conflict.useCurrent }));
    expect(onUseCurrent).toHaveBeenCalledWith(current);
  });
});
