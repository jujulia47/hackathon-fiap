import { ruleError, type FamilyMember, type TaskListItem } from '@hackathon/core';
import type { StoryContext } from '@storybook/nextjs-vite';
import preview from '#.storybook/preview';
import { expect, within } from 'storybook/test';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import {
  FAKE_CHILD,
  FAKE_CONTEXT,
  FAKE_SECOND_CHILD,
  fakeTask,
  type FakeBehavior,
} from '@/testing/fake-repositories';
import { TasksScreen } from './tasks-screen';

const text = messages.tasks;

const GUARDIAN: FamilyMember = { kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' };
const MEMBERS: FamilyMember[] = [GUARDIAN, FAKE_CHILD, FAKE_SECOND_CHILD];
const joao = { childId: FAKE_SECOND_CHILD.id, child: { displayName: FAKE_SECOND_CHILD.displayName, avatarColor: FAKE_SECOND_CHILD.avatarColor } };

const TASKS: TaskListItem[] = [
  fakeTask({ id: 't1', title: 'Escovar os dentes', icon: 'tooth', category: 'self_care', daysOfWeek: [1, 2, 3, 4, 5], timeOfDay: '07:30', crystals: 1, needsConfirmation: false, primarySkill: { id: 's1', key: 'self_care', name: 'Cuidado comigo' } }),
  fakeTask({ id: 't2', title: 'Regar as plantas', icon: 'plant', category: 'home', daysOfWeek: [0, 6], timeOfDay: '10:00', status: 'paused', ...joao, primarySkill: { id: 's2', key: 'home', name: 'Casa e família' } }),
  fakeTask({ id: 't3', title: 'Treino de futebol', icon: 'unknown-key', category: 'leisure', daysOfWeek: [1, 3, 5], timeOfDay: '18:00', crystals: 0, ...joao, primarySkill: { id: 's3', key: 'time', name: 'Tempo e rotina' } }),
  fakeTask({ id: 't4', title: 'Levar o livro da biblioteca', icon: 'book', daysOfWeek: [], dueDate: '2027-01-15', timeOfDay: '18:00', crystals: 5 }),
  fakeTask({ id: 't5', title: 'Arrumar a mochila' }),
];

const meta = preview.meta({
  title: 'Tarefas/TasksScreen',
  component: TasksScreen,
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: '/tasks', query: {} } } },
  decorators: [
    (Story, { parameters }) => (
      <FakeProviders
        members={(parameters.members as FamilyMember[] | undefined) ?? MEMBERS}
        tasks={(parameters.tasks as TaskListItem[] | undefined) ?? TASKS}
        queries={(parameters.queries as FakeBehavior | undefined) ?? 'ok'}
        mutations={(parameters.mutations as FakeBehavior | undefined) ?? 'ok'}
      >
        <Story />
      </FakeProviders>
    ),
  ],
});

/** The confirmation is in the top layer, outside the story's canvas. */
const page = ({ canvasElement }: Pick<StoryContext, 'canvasElement'>) => within(canvasElement.ownerDocument.body);

const navigation = (query: Record<string, string>) => ({ nextjs: { appDirectory: true, navigation: { pathname: '/tasks', query } } });

export const AllChildren = meta.story({
  name: 'Todos',
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { level: 2, name: 'Escovar os dentes' })).toBeVisible();
    await expect(canvas.getByText(text.count(5))).toBeVisible();
  },
});

export const OneChild = meta.story({
  name: 'Aba de um filho',
  parameters: navigation({ child: FAKE_SECOND_CHILD.id }),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { level: 2, name: 'Regar as plantas' })).toBeVisible();
    await expect(canvas.getByText(text.count(2))).toBeVisible();
  },
});

export const Canceled = meta.story({
  name: 'Canceladas',
  parameters: { ...navigation({ status: 'canceled' }), tasks: [fakeTask({ status: 'canceled' })] },
});

export const EmptyFilter = meta.story({
  name: 'Sem tarefas no filtro',
  parameters: navigation({ category: 'family' }),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { name: text.emptyTitle })).toBeVisible();
  },
});

export const NoChildren = meta.story({
  name: 'Sem filhos',
  parameters: { members: [GUARDIAN] },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { name: text.noChildrenTitle })).toBeVisible();
  },
});

export const Loading = meta.story({ name: 'Carregando', parameters: { queries: 'pending' } });

export const Failed = meta.story({
  name: 'Erro',
  parameters: { queries: { error: { kind: 'infrastructure', cause: 'offline' } } },
});

export const Pausing = meta.story({
  name: 'Pausando',
  parameters: { mutations: 'pending' },
  play: async (context) => {
    await context.userEvent.click(await context.canvas.findByRole('button', { name: text.pauseTask('Escovar os dentes') }));
    await expect(context.canvas.getByRole('button', { name: text.pausingTask('Escovar os dentes') })).toHaveAttribute('aria-busy', 'true');
  },
});

export const ConfirmCancel = meta.story({
  name: 'Confirmar cancelamento',
  play: async (context) => {
    await context.userEvent.click(await context.canvas.findByRole('button', { name: text.cancelTask('Arrumar a mochila') }));
    await expect(page(context).getByRole('dialog')).toHaveAccessibleName(text.cancelTitle('Arrumar a mochila'));
  },
});

export const VersionConflict = meta.story({
  name: 'Erro: conflito de versão',
  parameters: {
    mutations: {
      error: ruleError('version_conflict', {
        currentVersion: 2,
        updatedBy: 'guardian-2',
        updatedByName: 'Bruno Souza',
        updatedAt: '2026-12-22T13:05:00.000Z',
      }),
    },
  },
  play: async (context) => {
    await context.userEvent.click(await context.canvas.findByRole('button', { name: text.cancelTask('Arrumar a mochila') }));
    const dialog = within(page(context).getByRole('dialog'));
    await context.userEvent.click(dialog.getByRole('button', { name: text.confirmCancel }));
    await expect(await dialog.findByRole('alert')).toHaveTextContent('Bruno Souza mudou esta tarefa às 10:05');
  },
});

export const Mobile = meta.story({ name: 'Celular', globals: { viewport: { value: 'mobile1' } } });
