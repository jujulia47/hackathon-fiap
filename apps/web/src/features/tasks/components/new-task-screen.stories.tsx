import type { FamilyMember } from '@hackathon/core';
import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import { FAKE_CHILD, FAKE_CONTEXT, FAKE_SECOND_CHILD } from '@/testing/fake-repositories';
import { NewTaskScreen } from './new-task-screen';

const text = messages.taskForm;
const catalog = messages.taskCatalog;
const MEMBERS: FamilyMember[] = [
  { kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' },
  FAKE_CHILD,
  FAKE_SECOND_CHILD,
];

const withChild = (childId: string) => ({
  nextjs: { appDirectory: true, navigation: { pathname: '/tasks/new', query: { child: childId } } },
});

const meta = preview.meta({
  title: 'Tarefas/NewTaskScreen',
  component: NewTaskScreen,
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: '/tasks/new' } } },
  decorators: [
    (Story) => (
      <FakeProviders members={MEMBERS}>
        <Story />
      </FakeProviders>
    ),
  ],
});

export const Start = meta.story({
  name: 'Início, escolhendo o filho',
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { level: 2, name: catalog.startTitle })).toBeVisible();
    await expect(canvas.getByRole('combobox', { name: text.child })).toBeVisible();
  },
});

export const StartWithoutChild = meta.story({
  name: 'Início, sem filho escolhido',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: new RegExp(`^${catalog.fromCatalog} `) }));
    await expect(canvas.getByText(text.errors.childRequired)).toBeVisible();
  },
});

export const ChildCatalog = meta.story({
  name: 'Catálogo, modo criança',
  parameters: withChild(FAKE_CHILD.id),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: new RegExp(`^${catalog.fromCatalog} `) }));
    await expect(await canvas.findByRole('heading', { level: 3, name: 'Organização' })).toBeVisible();
  },
});

export const TeenCatalog = meta.story({
  name: 'Catálogo, modo adolescente',
  parameters: withChild(FAKE_SECOND_CHILD.id),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: new RegExp(`^${catalog.fromCatalog} `) }));
    await expect(await canvas.findByRole('heading', { level: 3, name: 'Dinheiro' })).toBeVisible();
  },
});

export const NoResults = meta.story({
  name: 'Catálogo, busca sem resultado',
  parameters: withChild(FAKE_CHILD.id),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: new RegExp(`^${catalog.fromCatalog} `) }));
    await userEvent.type(await canvas.findByRole('searchbox', { name: catalog.search }), 'xyz');
    await expect(canvas.getByRole('heading', { level: 3, name: catalog.noResultsTitle })).toBeVisible();
  },
});

export const FromCatalog = meta.story({
  name: 'Formulário vindo do catálogo',
  parameters: withChild(FAKE_CHILD.id),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: new RegExp(`^${catalog.fromCatalog} `) }));
    await userEvent.click(await canvas.findByRole('button', { name: /^Preparar a mochila \d/ }));
    await expect(await canvas.findByText(catalog.origin('Preparar a mochila'))).toBeVisible();
  },
});

export const ModeChanged = meta.story({
  name: 'Aviso: filho de outro modo',
  parameters: withChild(FAKE_CHILD.id),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: new RegExp(`^${catalog.fromCatalog} `) }));
    await userEvent.click(await canvas.findByRole('button', { name: /^Pôr a mesa \d/ }));
    await userEvent.selectOptions(await canvas.findByRole('combobox', { name: text.child }), FAKE_SECOND_CHILD.id);
    await expect(await canvas.findByText(catalog.modeChanged('Pôr a mesa', FAKE_SECOND_CHILD.displayName))).toBeVisible();
  },
});
