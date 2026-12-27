import preview from '#.storybook/preview';
import { fn } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { fakeHelpRequest } from '@/testing/fake-repositories';
import { HelpRequestRow } from './help-request-row';

// Sample requests of the stories (not screens of the app). "Now" is fixed: they say "há 12 minutos".
const NOW = new Date('2026-12-26T21:00:00Z');
const LUISA = { name: 'Luísa', color: 'gold' as const };

const BACKPACK = fakeHelpRequest({ id: 'backpack', createdAt: '2026-12-26T20:48:00Z' });
const ON_STEP = fakeHelpRequest({
  id: 'teeth',
  stepPosition: 1,
  createdAt: '2026-12-26T19:00:00Z',
  task: { title: 'Escovar os dentes', icon: 'toothbrush', category: 'self_care' },
});

const meta = preview.meta({
  title: 'Alertas/HelpRequestRow',
  component: HelpRequestRow,
  args: { help: BACKPACK, child: LUISA, now: NOW, attending: false, busy: false, onAttend: fn() },
  render: (args) => (
    <ul>
      <HelpRequestRow {...args} />
    </ul>
  ),
});

export const Open = meta.story({ name: 'Aberto' });
export const OnAStep = meta.story({ name: 'Num passo, há 2 horas', args: { help: ON_STEP } });
export const Attending = meta.story({ name: 'Marcando', args: { attending: true, busy: true } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: (args) => (
    <ThemeMatrix>
      <ul className="flex flex-col gap-3">
        <HelpRequestRow {...args} help={BACKPACK} />
        <HelpRequestRow {...args} help={ON_STEP} child={{ name: 'João', color: 'dusk' }} />
        <HelpRequestRow {...args} help={{ ...BACKPACK, id: 'attending' }} attending busy />
        <HelpRequestRow {...args} help={{ ...ON_STEP, id: 'waiting' }} busy />
      </ul>
    </ThemeMatrix>
  ),
});
