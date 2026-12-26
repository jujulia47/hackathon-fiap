import type { AlreadyApprovedDetail, ConfirmationItem, FamilyMember } from '@hackathon/core';
import preview from '#.storybook/preview';
import { expect, waitFor } from 'storybook/test';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import { FAKE_CHILD, FAKE_CONTEXT, FAKE_SECOND_CHILD, fakeConfirmation, type FakeBehavior } from '@/testing/fake-repositories';
import { ConfirmationsScreen } from './confirmations-screen';

const text = messages.confirmations;
// Sample items of the stories (not screens of the app). "Now" is fixed: the items say "hoje".
const NOW = new Date('2026-12-22T23:00:00Z');
const GUARDIAN: FamilyMember = { kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' };
const MEMBERS: FamilyMember[] = [GUARDIAN, FAKE_CHILD, FAKE_SECOND_CHILD];

const BACKPACK = fakeConfirmation({ id: 'backpack' });
const TEETH = fakeConfirmation({
  id: 'teeth',
  expectedMark: 'reminded',
  crystals: 5,
  awaitingConfirmationSince: '2026-12-22T22:20:00Z',
  task: { title: 'Escovar os dentes', icon: 'toothbrush', category: 'self_care', stepCount: 0 },
});
const TOYS = fakeConfirmation({
  id: 'toys',
  childId: FAKE_SECOND_CHILD.id,
  expectedMark: 'helped',
  crystals: 20,
  awaitingConfirmationSince: '2026-12-22T21:40:00Z',
  task: { title: 'Guardar os brinquedos', icon: 'ball', category: 'home', stepCount: 3 },
});
const PLANT = fakeConfirmation({
  id: 'plant',
  childId: FAKE_SECOND_CHILD.id,
  awaitingConfirmationSince: '2026-12-22T22:30:00Z',
  task: { title: 'Regar a planta', icon: 'plant', category: 'home', stepCount: 0 },
});
const QUEUE: ConfirmationItem[] = [TOYS, BACKPACK, TEETH, PLANT];
/** Bruno approved "Regar a planta" at 19h02, while the screen was open. */
const APPROVED_BY_BRUNO: Record<string, AlreadyApprovedDetail> = {
  plant: { approvedBy: 'guardian-2', approvedByName: 'Bruno', approvedAt: '2026-12-22T22:02:00Z' },
};

const meta = preview.meta({
  title: 'Confirmações/ConfirmationsScreen',
  component: ConfirmationsScreen,
  args: { now: NOW },
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: '/confirmations', query: {} } } },
  decorators: [
    (Story, { parameters }) => (
      <FakeProviders
        members={MEMBERS}
        confirmations={(parameters.queue as ConfirmationItem[] | undefined) ?? QUEUE}
        alreadyApproved={APPROVED_BY_BRUNO}
        queries={(parameters.queries as FakeBehavior | undefined) ?? 'ok'}
        mutations={(parameters.mutations as FakeBehavior | undefined) ?? 'ok'}
      >
        <Story />
      </FakeProviders>
    ),
  ],
});

export const ByChild = meta.story({
  name: 'Fila por filho',
  play: async ({ canvas }) => {
    // The family's order of children; inside each, the oldest completion first.
    const headings = await canvas.findAllByRole('heading', { level: 2 });
    await expect(headings).toHaveLength(2);
    await expect(headings[0]).toHaveTextContent(`${FAKE_CHILD.displayName}· ${text.childCount(2)}`);
    await expect(headings[1]).toHaveTextContent(`${FAKE_SECOND_CHILD.displayName}· ${text.childCount(2)}`);
    await expect(canvas.getByRole('checkbox', { name: 'Arrumar a mochila' })).toHaveAccessibleDescription('Concluída hoje às 19h02');
    await expect(canvas.getByText(text.marks.helped)).toBeVisible();
  },
});

export const ConfirmOne = meta.story({
  name: 'Confirmar uma',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: text.confirmItem('Arrumar a mochila') }));
    // The result in the Toast's live region; the item leaves; the focus goes to the next "Confirmar".
    await expect(await canvas.findByRole('status')).toHaveTextContent('Confirmada: Arrumar a mochila.');
    await waitFor(() => expect(canvas.queryByRole('checkbox', { name: 'Arrumar a mochila' })).toBeNull());
    await expect(canvas.getByRole('button', { name: text.confirmItem('Escovar os dentes') })).toHaveFocus();
  },
});

export const ConfirmSelected = meta.story({
  name: 'Confirmar selecionadas, uma já confirmada',
  play: async ({ canvas, userEvent }) => {
    const confirmSelected = await canvas.findByRole('button', { name: text.confirmSelected });
    await expect(confirmSelected).toBeDisabled();
    for (const title of ['Arrumar a mochila', 'Escovar os dentes', 'Guardar os brinquedos', 'Regar a planta']) {
      await userEvent.click(canvas.getByRole('checkbox', { name: title }));
    }
    await expect(canvas.getByRole('checkbox', { name: text.selectAll })).toBeChecked();
    await expect(confirmSelected).toHaveAccessibleDescription(text.selectedCount(4));
    await userEvent.click(confirmSelected);
    await expect(await canvas.findByRole('status')).toHaveTextContent('3 confirmadas. 1 já tinha sido confirmada por Bruno às 19h02.');
    // Nothing left: the empty state, and the focus on the title.
    await expect(await canvas.findByRole('heading', { name: text.emptyTitle })).toBeVisible();
    await expect(canvas.getByRole('heading', { level: 1, name: text.title })).toHaveFocus();
  },
});

export const SelectAllKeyboard = meta.story({
  name: 'Selecionar todas pelo teclado',
  play: async ({ canvas, userEvent }) => {
    const selectAll = await canvas.findByRole('checkbox', { name: text.selectAll });
    selectAll.focus();
    await userEvent.keyboard(' ');
    await expect(selectAll).toBeChecked();
    for (const checkbox of canvas.getAllByRole('checkbox')) await expect(checkbox).toBeChecked();
    // One unchecked: "Selecionar todas" is mixed.
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Regar a planta' }));
    await expect(selectAll).toBePartiallyChecked();
  },
});

export const RequestRevision = meta.story({
  name: 'Pedir revisão',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: text.requestRevisionItem('Guardar os brinquedos') }));
    const dialog = await canvas.findByRole('dialog', { name: text.revision.title });
    await expect(dialog).toHaveAccessibleDescription(text.revision.description('Guardar os brinquedos', FAKE_SECOND_CHILD.displayName));
    const note = canvas.getByRole('textbox', { name: text.revision.noteLabel });
    await waitFor(() => expect(note).toHaveFocus());
    await userEvent.type(note, 'Faltou guardar o carrinho.');
    await userEvent.click(canvas.getByRole('button', { name: text.revision.submit }));
    await expect(await canvas.findByRole('status')).toHaveTextContent(
      text.revision.sent('Guardar os brinquedos', FAKE_SECOND_CHILD.displayName),
    );
    // The item left: the focus goes to the next one.
    await waitFor(() => expect(canvas.getByRole('button', { name: text.confirmItem('Regar a planta') })).toHaveFocus());
  },
});

export const Empty = meta.story({ name: 'Vazio', parameters: { queue: [] } });

export const Loading = meta.story({ name: 'Carregando', parameters: { queries: 'pending' } });

export const Failed = meta.story({
  name: 'Erro ao carregar',
  parameters: { queries: { error: { kind: 'infrastructure', cause: 'offline' } } },
});

export const ActionFailed = meta.story({
  name: 'Erro ao confirmar',
  parameters: { mutations: { error: { kind: 'infrastructure', cause: 'offline' } } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: text.confirmItem('Arrumar a mochila') }));
    // An error never goes to a Toast: it stays on the page, and the item stays in the queue.
    await expect(await canvas.findByRole('alert')).toHaveTextContent(messages.errors.infrastructure);
    await expect(canvas.getByRole('checkbox', { name: 'Arrumar a mochila' })).toBeVisible();
  },
});

export const Mobile = meta.story({ name: 'Celular', globals: { viewport: { value: 'mobile1' } } });
