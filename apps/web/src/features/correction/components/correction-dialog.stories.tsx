import preview from '#.storybook/preview';
import type { CorrectionPreview } from '@hackathon/core';
import { expect, fn, waitFor } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import { fakeOccurrence, type FakeBehavior } from '@/testing/fake-repositories';
import { CorrectionDialog } from './correction-dialog';

const text = messages.correction;
const CHILD = 'Luísa';
const OCCURRENCE = fakeOccurrence({
  id: 'occurrence-done',
  status: 'done',
  doneAt: '2026-12-21T12:00:00Z',
  approvedAt: '2026-12-21T12:10:00Z',
});

const meta = preview.meta({
  title: 'Correção/CorrectionDialog',
  component: CorrectionDialog,
  args: {
    occurrence: OCCURRENCE,
    childName: CHILD,
    timeZone: 'America/Sao_Paulo',
    onClose: fn(),
    onDone: fn(),
  },
  decorators: [
    (Story, { parameters }) => (
      <FakeProviders
        occurrences={[OCCURRENCE]}
        correctionPreview={(parameters.correctionPreview as CorrectionPreview | undefined) ?? { credit: 10, balance: 25 }}
        mutations={(parameters.mutations as FakeBehavior | undefined) ?? 'ok'}
      >
        <Story />
      </FakeProviders>
    ),
  ],
});

export const Whole = meta.story({
  name: 'Saldo cobre tudo',
  play: async ({ canvas, userEvent, args }) => {
    await expect(await canvas.findByText(text.preview.whole(10, CHILD))).toBeVisible();
    const note = canvas.getByRole('textbox', { name: text.noteLabel });
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    // Empty: the field says what to do, and nothing is sent.
    await expect(note).toHaveAccessibleDescription(new RegExp(text.noteRequired));
    await expect(args.onDone).not.toHaveBeenCalled();

    await userEvent.type(note, 'Faltou guardar o estojo.');
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await waitFor(() =>
      expect(args.onDone).toHaveBeenCalledWith(
        OCCURRENCE,
        expect.objectContaining({ kind: 'corrected', reversed: 10, fromBalance: 10, absorbed: 0 }),
      ),
    );
  },
});

export const Partial = meta.story({
  name: 'Saldo cobre uma parte',
  parameters: { correctionPreview: { credit: 10, balance: 4 } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(text.preview.partial(4, 6, CHILD))).toBeVisible();
  },
});

export const AllSpent = meta.story({
  name: 'Cristais já usados',
  parameters: { correctionPreview: { credit: 10, balance: 0 } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(text.preview.allSpent(10, CHILD))).toBeVisible();
  },
});

export const NoCrystals = meta.story({
  name: 'Tarefa sem cristais',
  parameters: { correctionPreview: { credit: 0, balance: 7 } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(text.preview.noCrystals(CHILD))).toBeVisible();
  },
});

export const Failed = meta.story({
  name: 'Erro ao corrigir',
  parameters: { mutations: { error: { kind: 'rule', code: 'correction_window_closed' } } },
  play: async ({ canvas, userEvent, args }) => {
    const note = await canvas.findByRole('textbox', { name: text.noteLabel });
    await userEvent.type(note, 'Faltou o estojo.');
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await expect(await canvas.findByRole('alert')).toHaveTextContent(messages.errors.rule.correction_window_closed);
    // The note stays, to try again or copy.
    await expect(note).toHaveValue('Faltou o estojo.');
    await expect(args.onDone).not.toHaveBeenCalled();
  },
});

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: (args) => (
    <ThemeMatrix>
      <CorrectionDialog {...args} modal={false} />
    </ThemeMatrix>
  ),
});
