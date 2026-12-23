import type { FamilyMember } from '@hackathon/core';
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { messages } from '@/messages/pt-BR';
import { resetFakeNavigation } from '@/testing/fake-navigation';
import { FakeProviders } from '@/testing/fake-providers';
import { FAKE_CHILD, FAKE_CONTEXT, FAKE_SECOND_CHILD, type FakeOptions } from '@/testing/fake-repositories';
import { NewTaskScreen } from './new-task-screen';

vi.mock('next/navigation', async () => (await import('@/testing/fake-navigation')).fakeNavigation);

const text = messages.taskForm;
const catalog = messages.taskCatalog;
const MEMBERS: FamilyMember[] = [
  { kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' },
  FAKE_CHILD,
  FAKE_SECOND_CHILD,
];

function renderScreen(options: FakeOptions = {}) {
  return render(
    <FakeProviders members={MEMBERS} {...options}>
      <NewTaskScreen />
    </FakeProviders>,
  );
}

const startButton = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name} `) });
const itemButton = (title: string) => screen.getByRole('button', { name: new RegExp(`^${title} \\d`) });

beforeEach(() => resetFakeNavigation('/tasks/new'));

describe('NewTaskScreen: first step', () => {
  it('asks for the child before starting', async () => {
    renderScreen();
    await screen.findByRole('heading', { level: 2, name: catalog.startTitle });
    await userEvent.click(startButton(catalog.fromCatalog));
    const select = screen.getByRole('combobox', { name: text.child });
    expect(select).toHaveFocus();
    expect(select).toHaveAccessibleDescription(expect.stringContaining(text.errors.childRequired));
  });

  it('with the child in the link, goes straight to the catalog of its mode', async () => {
    resetFakeNavigation(`/tasks/new?child=${FAKE_CHILD.id}`);
    renderScreen();
    await screen.findByRole('heading', { level: 2, name: catalog.startTitle });
    expect(screen.queryByRole('combobox', { name: text.child })).toBeNull();
    await userEvent.click(startButton(catalog.fromCatalog));
    const title = await screen.findByRole('heading', { level: 2, name: catalog.catalogTitle(FAKE_CHILD.displayName) });
    expect(title).toHaveFocus();
    expect(screen.getByRole('heading', { level: 3, name: 'Organização' })).toBeVisible();
    expect(itemButton('Preparar a mochila')).toHaveAccessibleName(new RegExp(`${catalog.steps(4)},\\s?${catalog.crystals(10)}$`));
    // Child mode only: no "Dinheiro".
    expect(screen.queryByRole('heading', { level: 3, name: 'Dinheiro' })).toBeNull();
  });

  it('from scratch opens the empty form', async () => {
    resetFakeNavigation(`/tasks/new?child=${FAKE_CHILD.id}`);
    renderScreen();
    await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${catalog.fromScratch} `) }));
    expect(await screen.findByRole('textbox', { name: text.title })).toHaveValue('');
    expect(screen.queryByText(catalog.origin('Preparar a mochila'))).toBeNull();
  });
});

describe('NewTaskScreen: catalog', () => {
  async function openCatalog(childId = FAKE_CHILD.id) {
    resetFakeNavigation(`/tasks/new?child=${childId}`);
    renderScreen();
    await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${catalog.fromCatalog} `) }));
    await screen.findByRole('searchbox', { name: catalog.search });
  }

  it('the search narrows the list and says how many are left', async () => {
    await openCatalog();
    await userEvent.type(screen.getByRole('searchbox', { name: catalog.search }), 'mochila');
    expect(itemButton('Preparar a mochila')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Escovar os dentes/ })).toBeNull();
    expect(screen.getByText(catalog.results(1))).toBeInTheDocument();
    await userEvent.clear(screen.getByRole('searchbox', { name: catalog.search }));
    await userEvent.type(screen.getByRole('searchbox', { name: catalog.search }), 'xyz');
    expect(screen.getByRole('heading', { level: 3, name: catalog.noResultsTitle })).toBeVisible();
  });

  it('an item fills the form, all editable, with the days left empty', async () => {
    await openCatalog();
    await userEvent.click(itemButton('Preparar a mochila'));
    expect(await screen.findByText(catalog.origin('Preparar a mochila'))).toBeVisible();
    expect(screen.getByRole('textbox', { name: text.title })).toHaveValue('Preparar a mochila');
    expect(screen.getByRole('radio', { name: text.iconNames.backpack })).toBeChecked();
    expect(screen.getByRole('radio', { name: messages.tasks.categories.school })).toBeChecked();
    expect(screen.getByRole('textbox', { name: text.step(1) })).toHaveValue('Olhar a agenda de amanhã');
    expect(screen.getByRole('textbox', { name: text.step(4) })).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: text.crystals })).toHaveValue(10);
    expect(screen.getByText(text.skillsChosen('Organização', 1))).toBeVisible();
    const days = screen.getByRole('group', { name: text.days });
    for (const day of within(days).getAllByRole('checkbox')) expect(day).not.toBeChecked();

    await userEvent.clear(screen.getByRole('textbox', { name: text.title }));
    await userEvent.type(screen.getByRole('textbox', { name: text.title }), 'Mochila pronta');
    expect(screen.getByRole('textbox', { name: text.title })).toHaveValue('Mochila pronta');
  });

  it('"Trocar" goes back to the list, asking first when something changed', async () => {
    await openCatalog();
    await userEvent.click(itemButton('Arrumar a cama'));
    await userEvent.click(await screen.findByRole('button', { name: catalog.switchItem }));
    expect(await screen.findByRole('searchbox', { name: catalog.search })).toBeVisible();

    await userEvent.click(itemButton('Arrumar a cama'));
    await userEvent.type(await screen.findByRole('textbox', { name: text.title }), '!');
    await userEvent.click(screen.getByRole('button', { name: catalog.switchItem }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: text.leave.confirm }));
    expect(await screen.findByRole('searchbox', { name: catalog.search })).toBeVisible();
  });

  it('a child of another mode sends back to the list with a notice', async () => {
    await openCatalog();
    await userEvent.click(itemButton('Pôr a mesa'));
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: text.child }), FAKE_SECOND_CHILD.id);
    const notice = await screen.findByText(catalog.modeChanged('Pôr a mesa', FAKE_SECOND_CHILD.displayName));
    expect(notice.closest('[role="status"]')).not.toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: catalog.catalogTitle(FAKE_SECOND_CHILD.displayName) })).toBeVisible();
    expect(screen.getByRole('heading', { level: 3, name: 'Dinheiro' })).toBeVisible();
  });
});
