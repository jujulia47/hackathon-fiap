import { ruleError } from '@hackathon/core';
import type { StoryContext } from '@storybook/nextjs-vite';
import preview from '#.storybook/preview';
import { expect, fn, within } from 'storybook/test';
import { messages } from '@/messages/pt-BR';
import { FamilyProviders } from '@/features/family/testing/family-providers';
import type { FakeBehavior } from '@/features/family/testing/fake-repositories';
import { InviteDialog } from './invite-dialog';

const text = messages.inviteDialog;

const meta = preview.meta({
  title: 'Família/InviteDialog',
  component: InviteDialog,
  args: { open: true, onClose: fn() },
  decorators: [
    (Story, { parameters }) => (
      <FamilyProviders mutations={(parameters.mutations as FakeBehavior | undefined) ?? 'ok'}>
        <Story />
      </FamilyProviders>
    ),
  ],
});

/** The dialog is in the top layer, outside the story's canvas. */
const dialogOf = ({ canvasElement }: Pick<StoryContext, 'canvasElement'>) =>
  within(within(canvasElement.ownerDocument.body).getByRole('dialog'));

type Play = (context: Pick<StoryContext, 'canvasElement' | 'userEvent'>) => Promise<void>;

const fill: Play = async (context) => {
  await context.userEvent.type(dialogOf(context).getByRole('textbox', { name: text.name }), 'Bruno Souza');
};

const submit: Play = async (context) => {
  await fill(context);
  await context.userEvent.click(dialogOf(context).getByRole('button', { name: text.submit }));
};

export const Empty = meta.story({ name: 'Vazio' });
export const Filled = meta.story({ name: 'Preenchido', play: fill });

export const WithError = meta.story({
  name: 'Erro: nome vazio',
  play: async (context) => {
    await context.userEvent.click(dialogOf(context).getByRole('button', { name: text.submit }));
    await expect(dialogOf(context).getByText(messages.formErrors.nameRequired, { selector: 'a' })).toBeVisible();
  },
});

export const LimitReached = meta.story({
  name: 'Erro: limite de convites ativos',
  parameters: { mutations: { error: ruleError('invalid_transition') } },
  play: async (context) => {
    await submit(context);
    await expect(await dialogOf(context).findByText(messages.errors.rule.invalid_transition)).toBeVisible();
  },
});

export const Submitting = meta.story({
  name: 'Enviando',
  parameters: { mutations: 'pending' },
  play: async (context) => {
    await submit(context);
    await expect(dialogOf(context).getByRole('button', { name: text.submitting })).toHaveAttribute('aria-busy', 'true');
  },
});

export const Created = meta.story({
  name: 'Convite criado',
  play: async (context) => {
    await submit(context);
    await expect(await dialogOf(context).findByText('ABCD-2345')).toBeVisible();
  },
});

export const CreatedMobile = meta.story({
  name: 'Convite criado no celular',
  globals: { viewport: { value: 'mobile1' } },
  play: Created.input.play,
});
