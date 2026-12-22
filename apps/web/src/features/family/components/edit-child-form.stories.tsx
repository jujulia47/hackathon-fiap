import { ruleError } from '@hackathon/core';
import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { messages } from '@/messages/pt-BR';
import { FamilyProviders } from '@/features/family/testing/family-providers';
import { FAKE_CHILD, type FakeBehavior } from '@/features/family/testing/fake-repositories';
import { EditChildForm } from './edit-child-form';

const text = messages.children.profile;

const meta = preview.meta({
  title: 'Família/EditChildForm',
  component: EditChildForm,
  args: { child: FAKE_CHILD, timeZone: 'America/Sao_Paulo' },
  decorators: [
    (Story, { parameters }) => (
      <FamilyProviders
        members={[FAKE_CHILD]}
        mutations={(parameters.mutations as FakeBehavior | undefined) ?? 'ok'}
      >
        <Story />
      </FamilyProviders>
    ),
  ],
});

export const Filled = meta.story({ name: 'Preenchido' });

export const Empty = meta.story({
  name: 'Vazio (nome apagado)',
  play: async ({ canvas, userEvent }) => {
    await userEvent.clear(canvas.getByLabelText(messages.childForm.name));
  },
});

export const WithErrors = meta.story({
  name: 'Erro',
  play: async ({ canvas, userEvent }) => {
    await userEvent.clear(canvas.getByLabelText(messages.childForm.name));
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await expect(canvas.getByText(messages.formErrors.nameRequired, { selector: 'a' })).toBeVisible();
  },
});

export const RuleError = meta.story({
  name: 'Erro do servidor',
  parameters: { mutations: { error: ruleError('not_found') } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await expect(await canvas.findByText(messages.errors.rule.not_found)).toBeVisible();
  },
});

export const Submitting = meta.story({
  name: 'Enviando',
  parameters: { mutations: 'pending' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await expect(canvas.getByRole('button', { name: text.submitting })).toHaveAttribute('aria-busy', 'true');
  },
});

export const Saved = meta.story({
  name: 'Salvo',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await expect(await canvas.findByText(text.saved)).toBeVisible();
  },
});
