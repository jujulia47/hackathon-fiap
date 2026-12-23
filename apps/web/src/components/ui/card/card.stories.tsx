import preview from '#.storybook/preview';
import { expect, fn } from 'storybook/test';
import { Button } from '@/components/ui/button';
import { dividedItem } from '@/components/ui/divider';
import { ThemeMatrix } from '@/components/ui/story-support';
import { StatusBadge } from '@/components/ui/status-badge';
import { Card } from './card';

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'UI/Card',
  component: Card,
  tags: ['autodocs'],
  args: { title: 'Preparar a mochila', description: 'Todo dia, às 19h. Ana, 9 anos.' },
});

export const Default = meta.story({
  args: {
    children: <StatusBadge status="todo" />,
    actions: (
      <>
        <Button size="sm">Editar</Button>
        <Button size="sm" variant="ghost">
          Pausar
        </Button>
      </>
    ),
  },
});
export const Sunken = meta.story({ args: { variant: 'sunken' } });
/** A list inside a card: lines between the items (dividedItem), never a card for each item. */
export const WithList = meta.story({
  name: 'Com lista',
  args: {
    title: 'Hoje',
    description: undefined,
    children: (
      <ul className="flex flex-col">
        {['Escovar os dentes', 'Preparar a mochila', 'Regar as plantas'].map((item) => (
          <li key={item} className={`py-3 text-body first:pt-0 last:pb-0 ${dividedItem}`}>
            {item}
          </li>
        ))}
      </ul>
    ),
  },
});
export const WithoutTitle = meta.story({ args: { title: undefined, children: <p className="text-body">Só conteúdo.</p> } });
export const InteractiveLink = meta.story({
  name: 'Interativo (link)',
  args: { variant: 'interactive', href: '/tasks/1', headingLevel: 3 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { level: 3, name: 'Preparar a mochila' })).toBeInTheDocument();
    await expect(canvas.getAllByRole('link')).toHaveLength(1);
  },
});
export const InteractiveButton = meta.story({
  name: 'Interativo (botão)',
  args: { variant: 'interactive', onClick: fn() },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Preparar a mochila' }));
    await expect(args.variant === 'interactive' && args.onClick).toHaveBeenCalledOnce();
  },
});
export const InteractiveHover = meta.story({
  name: 'Interativo com hover',
  args: { variant: 'interactive', href: '/tasks/1' },
  parameters: { pseudo: { hover: true } },
});

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <div className="flex flex-col gap-4">
        <Card
          title="Preparar a mochila"
          headingLevel={3}
          description="Todo dia, às 19h."
          actions={<Button size="sm">Editar</Button>}
        >
          <StatusBadge status="in_progress" />
        </Card>
        <Card variant="sunken" title="Escovar os dentes" headingLevel={3} description="Manhã e noite." />
        <Card variant="interactive" href="/tasks/1" title="Regar as plantas" headingLevel={3} description="Sábado." />
      </div>
    </ThemeMatrix>
  ),
});
