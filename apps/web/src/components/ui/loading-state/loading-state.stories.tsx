import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { LoadingState } from './loading-state';

const meta = preview.meta({ title: 'UI/LoadingState', component: LoadingState, tags: ['autodocs'] });

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Carregando…');
  },
});
export const FiveLines = meta.story({ name: 'Cinco linhas', args: { lines: 5, label: 'Carregando as tarefas…' } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <LoadingState />
    </ThemeMatrix>
  ),
});
