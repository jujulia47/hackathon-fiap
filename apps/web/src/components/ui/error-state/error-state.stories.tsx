import preview from '#.storybook/preview';
import { fn } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { ErrorState } from './error-state';

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'UI/ErrorState',
  component: ErrorState,
  tags: ['autodocs'],
  args: {
    title: 'Não deu para abrir as tarefas',
    description: 'Pode ser uma instabilidade rápida. Tente de novo em instantes.',
    onRetry: fn(),
  },
});

export const Default = meta.story({});
export const WithCode = meta.story({ name: 'Com código', args: { code: '2848392011' } });
export const WithoutRetry = meta.story({ name: 'Sem tentar de novo', args: { onRetry: undefined } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: (args) => (
    <ThemeMatrix>
      <ErrorState {...args} headingLevel={3} code="2848392011" />
    </ThemeMatrix>
  ),
});
