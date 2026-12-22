import preview from '#.storybook/preview';
import { ThemeMatrix } from '@/components/ui/story-support';
import { TextField } from '@/components/ui/text-field';
import { ErrorSummary } from './error-summary';

// Sample texts of the stories (not screens of the app).
const ITEMS = [
  { message: 'Escreva o nome.', fieldId: 'story-name' },
  { message: 'Não deu para falar com o servidor. Tente de novo.' },
];

const meta = preview.meta({
  title: 'UI/ErrorSummary',
  component: ErrorSummary,
  tags: ['autodocs'],
  args: { items: ITEMS },
  render: (args) => (
    <div className="flex flex-col gap-6">
      <ErrorSummary {...args} />
      <TextField id="story-name" label="Nome" error="Escreva o nome." />
    </div>
  ),
});

export const Default = meta.story({});
export const OneField = meta.story({ args: { items: ITEMS.slice(0, 1) } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <ErrorSummary items={ITEMS.map(({ message }) => ({ message }))} />
    </ThemeMatrix>
  ),
});
