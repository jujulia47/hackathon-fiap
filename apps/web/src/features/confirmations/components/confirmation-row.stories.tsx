import preview from '#.storybook/preview';
import { fn } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { fakeConfirmation } from '@/testing/fake-repositories';
import { ConfirmationRow } from './confirmation-row';

// Sample items of the stories (not screens of the app). "Now" is fixed: the items say "hoje".
const NOW = new Date('2026-12-22T23:00:00Z');
const TIME_ZONE = 'America/Sao_Paulo';

const ALONE = fakeConfirmation({ id: 'alone' });
const REMINDED = fakeConfirmation({
  id: 'reminded',
  expectedMark: 'reminded',
  crystals: 15,
  task: { title: 'Escovar os dentes', icon: 'toothbrush', category: 'self_care', stepCount: 0 },
});
const HELPED = fakeConfirmation({
  id: 'helped',
  expectedMark: 'helped',
  crystals: 20,
  awaitingConfirmationSince: '2026-12-22T01:30:00Z',
  task: { title: 'Guardar os brinquedos', icon: 'ball', category: 'home', stepCount: 3 },
});

const meta = preview.meta({
  title: 'Confirmações/ConfirmationRow',
  component: ConfirmationRow,
  args: {
    item: ALONE,
    timeZone: TIME_ZONE,
    now: NOW,
    selected: false,
    onSelectedChange: fn(),
    confirming: false,
    busy: false,
    onConfirm: fn(),
    onRequestRevision: fn(),
  },
  render: (args) => (
    <ul>
      <ConfirmationRow {...args} />
    </ul>
  ),
});

export const Alone = meta.story({ name: 'Sozinho' });
export const Reminded = meta.story({ name: 'Com lembrete', args: { item: REMINDED } });
export const Helped = meta.story({ name: 'Com ajuda, ontem', args: { item: HELPED } });
export const Selected = meta.story({ name: 'Selecionada', args: { selected: true } });
export const Confirming = meta.story({ name: 'Confirmando', args: { confirming: true, busy: true } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: (args) => (
    <ThemeMatrix>
      <ul className="flex flex-col gap-3">
        <ConfirmationRow {...args} item={ALONE} />
        <ConfirmationRow {...args} item={REMINDED} selected />
        <ConfirmationRow {...args} item={HELPED} />
        <ConfirmationRow {...args} item={{ ...ALONE, id: 'confirming' }} confirming busy />
        <ConfirmationRow {...args} item={{ ...REMINDED, id: 'waiting' }} busy />
      </ul>
    </ThemeMatrix>
  ),
});
