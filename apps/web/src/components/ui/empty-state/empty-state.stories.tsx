import preview from '#.storybook/preview';
import { InboxIcon, ListIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { ThemeMatrix } from '@/components/ui/story-support';
import { EmptyState } from './empty-state';

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'UI/EmptyState',
  component: EmptyState,
  tags: ['autodocs'],
  args: {
    icon: <ListIcon className="size-icon-lg" />,
    title: 'Nenhuma tarefa ainda',
    description: 'Crie a primeira tarefa da rotina da família.',
    action: <Button>Criar tarefa</Button>,
  },
});

export const WithAction = meta.story({});
export const WithoutAction = meta.story({
  args: { icon: <InboxIcon className="size-icon-lg" />, title: 'Nada para confirmar', action: undefined },
});

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: (args) => (
    <ThemeMatrix>
      <EmptyState {...args} />
    </ThemeMatrix>
  ),
});
