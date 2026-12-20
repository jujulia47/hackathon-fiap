import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { Tabs } from './tabs';

// Sample texts of the stories (not screens of the app).
const children = [
  { id: 'all', label: 'Todos', panel: <p className="text-body">Tarefas de todos os filhos.</p> },
  { id: 'ana', label: 'Ana', panel: <p className="text-body">Tarefas da Ana.</p> },
  { id: 'leo', label: 'Leo', panel: <p className="text-body">Tarefas do Leo.</p> },
];
const periods = [
  { id: 'today', label: 'Hoje', panel: <p className="text-body">Hoje.</p> },
  { id: 'week', label: 'Semana', panel: <p className="text-body">Esta semana.</p> },
  { id: 'month', label: 'Mês', panel: <p className="text-body">Este mês.</p> },
];

const meta = preview.meta({
  title: 'UI/Tabs',
  component: Tabs,
  tags: ['autodocs'],
  args: { label: 'Filho', items: children },
});

export const Children = meta.story({
  name: 'Filtro por filho',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('tab', { name: 'Todos' }));
    await userEvent.keyboard('{End}');
    await expect(canvas.getByRole('tab', { name: 'Leo' })).toHaveAttribute('aria-selected', 'true');
  },
});
export const Period = meta.story({ name: 'Filtro por período', args: { label: 'Período', items: periods } });
export const Focus = meta.story({ name: 'Foco', parameters: { pseudo: { focusVisible: true } } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <Tabs label="Filho" items={children} defaultValue="ana" />
      <Tabs label="Período" items={periods} />
    </ThemeMatrix>
  ),
});
