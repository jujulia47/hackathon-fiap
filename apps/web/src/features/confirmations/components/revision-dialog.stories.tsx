import preview from '#.storybook/preview';
import { expect, fn } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import { fakeConfirmation, type FakeBehavior } from '@/testing/fake-repositories';
import { RevisionDialog } from './revision-dialog';

const text = messages.confirmations.revision;
const ITEM = fakeConfirmation();

const meta = preview.meta({
  title: 'Confirmações/RevisionDialog',
  component: RevisionDialog,
  args: {
    item: ITEM,
    childName: 'Luísa Souza',
    timeZone: 'America/Sao_Paulo',
    onClose: fn(),
    onSent: fn(),
  },
  decorators: [
    (Story, { parameters }) => (
      <FakeProviders confirmations={[ITEM]} mutations={(parameters.mutations as FakeBehavior | undefined) ?? 'ok'}>
        <Story />
      </FakeProviders>
    ),
  ],
});

export const Open = meta.story({
  name: 'Aberto',
  play: async ({ canvas, userEvent, args }) => {
    const note = await canvas.findByRole('textbox', { name: text.noteLabel });
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    // Empty: the field says what to do, and nothing is sent.
    await expect(note).toHaveAccessibleDescription(new RegExp(text.noteRequired));
    await expect(args.onSent).not.toHaveBeenCalled();

    await userEvent.type(note, 'Faltou guardar o tênis.');
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await expect(args.onSent).toHaveBeenCalledWith(ITEM);
  },
});

export const Sending = meta.story({
  name: 'Enviando',
  parameters: { mutations: 'pending' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByRole('textbox', { name: text.noteLabel }), 'Faltou o tênis.');
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await expect(await canvas.findByRole('button', { name: text.sending })).toHaveAttribute('aria-busy', 'true');
  },
});

export const Failed = meta.story({
  name: 'Erro ao enviar',
  parameters: { mutations: { error: { kind: 'rule', code: 'invalid_transition' } } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByRole('textbox', { name: text.noteLabel }), 'Faltou o tênis.');
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await expect(await canvas.findByRole('alert')).toHaveTextContent(messages.errors.rule.invalid_transition);
  },
});

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: (args) => (
    <ThemeMatrix>
      <RevisionDialog {...args} modal={false} />
    </ThemeMatrix>
  ),
});
