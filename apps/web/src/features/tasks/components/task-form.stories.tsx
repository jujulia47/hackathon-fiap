import { ruleError, type FamilyMember, type TaskDetail } from '@hackathon/core';
import type { StoryContext } from '@storybook/nextjs-vite';
import preview from '#.storybook/preview';
import { expect, within } from 'storybook/test';
import { newTaskState, taskStateOf } from '@/features/tasks/lib/task-form-state';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import {
  FAKE_CHILD,
  FAKE_CONTEXT,
  FAKE_SECOND_CHILD,
  fakeTaskDetail,
  type FakeBehavior,
} from '@/testing/fake-repositories';
import { TaskForm } from './task-form';

const text = messages.taskForm;
const CHILDREN = [FAKE_CHILD, FAKE_SECOND_CHILD];
const MEMBERS: FamilyMember[] = [
  { kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' },
  ...CHILDREN,
];
const OPENED = fakeTaskDetail({ version: 1, crystals: 15, timeOfDay: '20:00', timerMinutes: 10, needsConfirmation: true });

const meta = preview.meta({
  title: 'Tarefas/TaskForm',
  component: TaskForm,
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: '/tasks/new' } } },
  args: { familyChildren: CHILDREN, initial: newTaskState(FAKE_CHILD.id), timeZone: 'America/Sao_Paulo' },
  decorators: [
    (Story, { parameters }) => (
      <FakeProviders
        members={MEMBERS}
        mutations={(parameters.mutations as FakeBehavior | undefined) ?? 'ok'}
        taskDetails={(parameters.taskDetails as TaskDetail[] | undefined) ?? []}
      >
        <Story />
      </FakeProviders>
    ),
  ],
});

type Play = (context: Pick<StoryContext, 'canvas' | 'userEvent'>) => Promise<void>;

const fill: Play = async ({ canvas, userEvent }) => {
  await userEvent.type(canvas.getByRole('textbox', { name: text.title }), 'Arrumar a mochila');
  await userEvent.click(canvas.getByRole('radio', { name: text.iconNames.backpack }));
  await userEvent.click(canvas.getByRole('radio', { name: messages.tasks.categories.school }));
  await userEvent.click(canvas.getByRole('button', { name: text.shortcutNames.weekdays }));
  for (const step of ['Separar os cadernos', 'Guardar o estojo', 'Fechar o zíper']) {
    await userEvent.click(canvas.getByRole('button', { name: text.addStep }));
    await userEvent.keyboard(step);
  }
};

export const Empty = meta.story({ name: 'Nova, vazia' });

export const NoChildChosen = meta.story({ name: 'Nova, sem filho escolhido', args: { initial: newTaskState(null) } });

export const Filled = meta.story({
  name: 'Nova, preenchida',
  play: async (context) => {
    await fill(context);
    await expect(context.canvas.getByText('Dias úteis às 18:00')).toBeVisible();
  },
});

export const Errors = meta.story({
  name: 'Erros',
  args: { initial: newTaskState(null) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: text.submitCreate }));
    await expect(await canvas.findByText(text.errors.titleRequired, { selector: 'a' })).toBeVisible();
  },
});

export const Once = meta.story({
  name: 'Uma vez',
  args: { initial: { ...newTaskState(FAKE_CHILD.id), repeat: 'once', dueDate: '2027-01-15' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Única · 15/01/2027 às 18:00')).toBeVisible();
  },
});

export const SkillsOpen = meta.story({
  name: 'Habilidades abertas',
  args: { initial: { ...newTaskState(FAKE_CHILD.id), category: 'school' } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: text.skillsToggle }));
    await userEvent.click(await canvas.findByRole('checkbox', { name: 'Organização' }));
    await expect(canvas.getByRole('radiogroup', { name: text.primarySkill })).toBeVisible();
  },
});

export const Sending = meta.story({
  name: 'Enviando',
  parameters: { mutations: 'pending' },
  play: async (context) => {
    await fill(context);
    await context.userEvent.click(context.canvas.getByRole('button', { name: text.submitCreate }));
    await expect(context.canvas.getByRole('button', { name: text.submitting })).toHaveAttribute('aria-busy', 'true');
  },
});

export const Editing = meta.story({
  name: 'Edição',
  args: { task: OPENED, initial: taskStateOf(OPENED, 'skill-school') },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(text.nextTimeNote)).toBeVisible();
  },
});

export const VersionConflict = meta.story({
  name: 'Edição: conflito de versão',
  args: { task: OPENED, initial: taskStateOf(OPENED, 'skill-school') },
  parameters: {
    taskDetails: [{ ...OPENED, version: 2, crystals: 20, timeOfDay: '19:30' }],
    mutations: {
      error: ruleError('version_conflict', {
        currentVersion: 2,
        updatedBy: 'guardian-2',
        updatedByName: 'Bruno Souza',
        updatedAt: '2026-12-22T13:05:00.000Z',
      }),
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: text.submitSave }));
    await expect(await canvas.findByText('Horário: 20:00 → 19:30')).toBeVisible();
  },
});

export const LeaveDialog = meta.story({
  name: 'Sair sem salvar',
  play: async ({ canvas, userEvent, canvasElement }: Pick<StoryContext, 'canvas' | 'userEvent' | 'canvasElement'>) => {
    await userEvent.type(canvas.getByRole('textbox', { name: text.title }), 'Arrumar');
    await userEvent.click(canvas.getByRole('link', { name: text.cancel }));
    // The dialog is in the top layer, outside the canvas.
    await expect(within(canvasElement.ownerDocument.body).getByRole('dialog')).toHaveAccessibleName(text.leave.title);
  },
});

export const Mobile = meta.story({ name: 'Celular', globals: { viewport: { value: 'mobile1' } }, play: fill });
