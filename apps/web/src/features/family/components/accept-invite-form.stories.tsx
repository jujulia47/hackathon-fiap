import { ruleError } from '@hackathon/core';
import type { StoryContext } from '@storybook/nextjs-vite';
import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { messages } from '@/messages/pt-BR';
import { FamilyProviders } from '@/features/family/testing/family-providers';
import type { FakeBehavior } from '@/features/family/testing/fake-repositories';
import { AcceptInviteForm } from './accept-invite-form';

const text = messages.onboarding.invite;

const meta = preview.meta({
  title: 'Família/AcceptInviteForm',
  component: AcceptInviteForm,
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
  await userEvent.type(canvas.getByLabelText(text.code), 'ABCD-2345');
  await userEvent.type(canvas.getByLabelText(text.yourName), 'Davi Souza');
  await userEvent.click(canvas.getByRole('radio', { name: messages.ui.avatarColors.forest }));
};

const submitFilled: Play = async (context) => {
  await fill(context);
  await context.userEvent.click(context.canvas.getByRole('button', { name: text.submit }));
};

export const Empty = meta.story({ name: 'Vazio' });
export const Filled = meta.story({ name: 'Preenchido', play: fill });

export const WrongCode = meta.story({
  name: 'Erro: código errado',
  parameters: { mutations: { error: ruleError('invalid_code') } },
  play: async (context) => {
    await submitFilled(context);
    await expect(await context.canvas.findByText(messages.errors.rule.invalid_code, { selector: 'a' })).toBeVisible();
  },
});

export const TooManyAttempts = meta.story({
  name: 'Erro: muitas tentativas',
  parameters: {
    mutations: { error: ruleError('too_many_attempts', { retryAfter: new Date(Date.now() + 15 * 60_000).toISOString() }) },
  },
  play: submitFilled,
});

export const Submitting = meta.story({
  name: 'Enviando',
  parameters: { mutations: 'pending' },
  play: async (context) => {
    await submitFilled(context);
    await expect(context.canvas.getByRole('button', { name: text.submitting })).toHaveAttribute('aria-busy', 'true');
  },
});
