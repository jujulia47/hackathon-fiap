import preview from '#.storybook/preview';
import { expect, fn, waitFor, within } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import { FAKE_CHILD, fakeCrystalEntry, type FakeOptions } from '@/testing/fake-repositories';
import { CrystalStatement } from './crystal-statement';
import { CrystalsSection } from './crystals-section';

const text = messages.children.crystals;
const ZONE = 'America/Sao_Paulo';

// Luísa's statement, newest first (sample data of the stories).
const REVERSAL = fakeCrystalEntry({
  id: 'reversal',
  kind: 'reversal',
  amount: -25,
  createdAt: '2026-12-22T12:00:00Z',
  taskTitle: 'Lavar a louça',
  reversesId: 'dishes',
  linkedId: 'absorbed',
  author: { kind: 'guardian', name: 'Ana Souza' },
});
const ABSORBED = fakeCrystalEntry({
  id: 'absorbed',
  kind: 'family_adjustment',
  amount: 15,
  createdAt: '2026-12-22T12:00:00Z',
  taskTitle: 'Lavar a louça',
  reason: 'ajuste absorvido pela família',
  linkedId: 'reversal',
  author: { kind: 'guardian', name: 'Ana Souza' },
});
const MOVIE = fakeCrystalEntry({ id: 'movie', kind: 'redemption', amount: -30, createdAt: '2026-12-21T22:00:00Z', occurrenceId: null, taskTitle: null, reason: 'Escolher o filme' });
const APPROVED = fakeCrystalEntry({ id: 'bed', amount: 10, createdAt: '2026-12-21T11:00:00Z', author: { kind: 'guardian', name: 'Bruno Souza' } });
const AUTOMATIC = fakeCrystalEntry({ id: 'plants', amount: 5, createdAt: '2026-12-20T23:00:00Z', taskTitle: 'Regar as plantas', author: { kind: 'system', name: null } });
const DISHES = fakeCrystalEntry({ id: 'dishes', amount: 25, createdAt: '2026-12-20T21:00:00Z', taskTitle: 'Lavar a louça' });
const BACKPACK = fakeCrystalEntry({ id: 'backpack', amount: 20, createdAt: '2026-12-19T21:30:00Z', taskTitle: 'Preparar a mochila' });
const STATEMENT = [REVERSAL, ABSORBED, MOVIE, APPROVED, AUTOMATIC, DISHES, BACKPACK];

const WITH_STATEMENT: FakeOptions = { crystals: { [FAKE_CHILD.id]: { balance: 25, onTheWay: 20, entries: STATEMENT } } };

const meta = preview.meta({
  title: 'Família/CrystalsSection',
  component: CrystalsSection,
  args: { child: FAKE_CHILD, timeZone: ZONE },
  decorators: [
    (Story, { parameters }) => (
      <FakeProviders {...((parameters.fakes as FakeOptions | undefined) ?? WITH_STATEMENT)}>
        <Story />
      </FakeProviders>
    ),
  ],
});

export const WithStatement = meta.story({
  name: 'Com extrato',
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(text.statement)).toBeVisible();
    await expect(canvas.getByText('25 cristais')).toBeInTheDocument();
    await expect(canvas.getByText('20 cristais a caminho')).toBeInTheDocument();
    await expect(canvas.getByText(text.onTheWayHint('Luísa'))).toBeVisible();
    // The correction: the reversal, then the family's adjustment, highlighted and explained.
    const reversal = canvasEntry(canvas, 'reversal');
    await expect(within(reversal).getByText('Estorno: Lavar a louça')).toBeVisible();
    await expect(within(reversal).getByText('menos 25 cristais')).toBeInTheDocument();
    const absorbed = canvasEntry(canvas, 'absorbed');
    await expect(within(absorbed).getByText(text.lines.absorbed)).toBeVisible();
    await expect(within(absorbed).getByText(text.absorbedExplanation('Luísa', 15))).toBeVisible();
    await expect(within(canvasEntry(canvas, 'bed')).getByText('Aprovada por Bruno Souza', { exact: false })).toBeVisible();
    await expect(within(canvasEntry(canvas, 'plants')).getByText('Confirmada automaticamente', { exact: false })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: text.more })).toBeNull();
  },
});

/** The element of one entry (data-crystal-entry). */
function canvasEntry(canvas: { getByText: (text: string) => HTMLElement }, id: string): HTMLElement {
  const element = canvas.getByText(text.statement).ownerDocument.querySelector<HTMLElement>(`[data-crystal-entry="${id}"]`);
  if (!element) throw new Error(`No entry ${id}`);
  return element;
}

export const Empty = meta.story({
  name: 'Vazio',
  parameters: { fakes: { crystals: {} } satisfies FakeOptions },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(text.empty)).toBeVisible();
    await expect(canvas.getByText('0 cristais')).toBeInTheDocument();
    await expect(canvas.queryByText(text.onTheWay)).toBeNull();
  },
});

const MANY = Array.from({ length: 25 }, (_, index) =>
  fakeCrystalEntry({ id: `c${index}`, amount: 2, createdAt: new Date(Date.UTC(2026, 11, 22, 12, 59 - index)).toISOString() }),
);

export const SeeMore = meta.story({
  name: 'Ver mais',
  parameters: { fakes: { crystals: { [FAKE_CHILD.id]: { balance: 50, entries: MANY } } } satisfies FakeOptions },
  play: async ({ canvas, userEvent, canvasElement }) => {
    const more = await canvas.findByRole('button', { name: text.more });
    await expect(canvasElement.querySelectorAll('[data-crystal-entry]')).toHaveLength(20);
    await userEvent.click(more);
    await expect(await canvas.findByText(text.statement)).toBeVisible();
    await waitFor(() => expect(canvasElement.querySelectorAll('[data-crystal-entry]')).toHaveLength(25));
    await expect(canvas.queryByRole('button', { name: text.more })).toBeNull();
  },
});

export const Loading = meta.story({ name: 'Carregando', parameters: { fakes: { crystalQueries: 'pending' } satisfies FakeOptions } });

export const Failed = meta.story({
  name: 'Erro',
  parameters: { fakes: { crystalQueries: { error: { kind: 'infrastructure', cause: 'offline' } } } satisfies FakeOptions },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(text.loadError)).toBeVisible();
  },
});

/** The statement itself in the four themes (axe checks each one). */
export const AllThemes = meta.story({
  name: 'Todos os temas',
  render: () => (
    <ThemeMatrix>
      <CrystalStatement
        childName="Luísa"
        timeZone={ZONE}
        summary={{ balance: 25, onTheWay: 20 }}
        entries={STATEMENT}
        hasMore
        loadingMore={false}
        onMore={fn()}
      />
    </ThemeMatrix>
  ),
});
