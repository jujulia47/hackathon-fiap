import { ruleError } from '@hackathon/core';
import type { StoryContext } from '@storybook/nextjs-vite';
import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { messages } from '@/messages/pt-BR';
import { FamilyProviders } from '@/features/family/testing/family-providers';
import type { FakeBehavior } from '@/features/family/testing/fake-repositories';
import { CreateFamilyForm } from './create-family-form';

const text = messages.onboarding.family;

const meta = preview.meta({
  title: 'Família/CreateFamilyForm',
  component: CreateFamilyForm,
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
  await userEvent.type(canvas.getByLabelText(text.familyName), 'Família Souza');
  await userEvent.type(canvas.getByLabelText(text.yourName), 'Ana Souza');
  await userEvent.click(canvas.getByRole('radio', { name: messages.ui.avatarColors.teal }));
};

export const Empty = meta.story({ name: 'Vazio' });
export const Filled = meta.story({ name: 'Preenchido', play: fill });

export const WithErrors = meta.story({
  name: 'Erro',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await expect(canvas.getByText(messages.formErrors.familyNameRequired, { selector: 'a' })).toBeVisible();
  },
});

export const RuleError = meta.story({
  name: 'Erro do servidor',
  parameters: { mutations: { error: ruleError('invalid_transition') } },
  play: async (context) => {
    await fill(context);
    await context.userEvent.click(context.canvas.getByRole('button', { name: text.submit }));
    await expect(await context.canvas.findByText(messages.errors.rule.invalid_transition)).toBeVisible();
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
