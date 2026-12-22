import { ruleError } from '@hackathon/core';
import type { StoryContext } from '@storybook/nextjs-vite';
import preview from '#.storybook/preview';
import { expect, fn } from 'storybook/test';
import { messages } from '@/messages/pt-BR';
import { FamilyProviders } from '@/features/family/testing/family-providers';
import type { FakeBehavior } from '@/features/family/testing/fake-repositories';
import { AddChildForm } from './add-child-form';

const text = messages.childForm;
const year = new Date().getFullYear();

const meta = preview.meta({
  title: 'Família/AddChildForm',
  component: AddChildForm,
  args: { timeZone: 'America/Sao_Paulo', onAdded: fn() },
  parameters: { nextjs: { appDirectory: true } },
  decorators: [
    (Story, { parameters }) => (
      <FamilyProviders mutations={(parameters.mutations as FakeBehavior | undefined) ?? 'ok'}>
        <Story />
      </FamilyProviders>
    ),
  ],
});

/** What the plays of this file use from the story context. */
type Play = (context: Pick<StoryContext, 'canvas' | 'userEvent'>) => Promise<void>;

const fill: Play = async ({ canvas, userEvent }) => {
  await userEvent.type(canvas.getByLabelText(text.name), 'Bia Souza');
  await userEvent.selectOptions(canvas.getByLabelText(messages.ui.month), messages.ui.monthNames[2]);
  await userEvent.selectOptions(canvas.getByLabelText(messages.ui.year), String(year - 8));
  await userEvent.click(canvas.getByRole('radio', { name: messages.ui.avatarColors.gold }));
};

export const Empty = meta.story({ name: 'Vazio' });

export const Filled = meta.story({
  name: 'Preenchido',
  play: async (context) => {
    await fill(context);
    await expect(context.canvas.getByRole('radio', { name: messages.childModes.child.label })).toBeChecked();
  },
});

export const WithErrors = meta.story({
  name: 'Erro',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await expect(canvas.getByText(messages.formErrors.nameRequired, { selector: 'a' })).toBeVisible();
  },
});

export const RuleError = meta.story({
  name: 'Erro do servidor',
  parameters: { mutations: { error: ruleError('invalid_input') } },
  play: async (context) => {
    await fill(context);
    await context.userEvent.click(context.canvas.getByRole('button', { name: text.submit }));
    await expect(await context.canvas.findByText(messages.errors.rule.invalid_input)).toBeVisible();
  },
});

export const Submitting = meta.story({
  name: 'Enviando',
  parameters: { mutations: 'pending' },
  play: async (context) => {
    await fill(context);
    await context.userEvent.click(context.canvas.getByRole('button', { name: text.submit }));
    await expect(context.canvas.getByRole('button', { name: text.submitting })).toHaveAttribute('aria-busy', 'true');
  },
});

export const Mobile = meta.story({ name: 'Celular', globals: { viewport: { value: 'mobile1' } }, play: fill });
