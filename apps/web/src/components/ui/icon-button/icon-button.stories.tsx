import preview from '#.storybook/preview';
import { expect, fn } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { ICON_BUTTON_VARIANTS, IconButton } from '@/components/ui/icon-button';

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'UI/IconButton',
  component: IconButton,
  tags: ['autodocs'],
  args: { icon: 'close', label: 'Fechar', onClick: fn() },
  argTypes: { variant: { control: 'select', options: ICON_BUTTON_VARIANTS } },
});

export const Secondary = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Fechar' }));
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
});
export const Ghost = meta.story({ args: { variant: 'ghost' } });
export const Round = meta.story({ args: { variant: 'round', icon: 'plus', label: 'Nova tarefa' } });
export const Hover = meta.story({ parameters: { pseudo: { hover: true } } });
export const Focus = meta.story({ name: 'Foco', parameters: { pseudo: { focusVisible: true } } });
export const Disabled = meta.story({ args: { disabled: true } });
export const Loading = meta.story({
  name: 'Carregando',
  args: { loading: true },
  play: async ({ canvas, args, userEvent }) => {
    const button = canvas.getByRole('button', { name: 'Fechar' });
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    await expect(args.onClick).not.toHaveBeenCalled();
  },
});

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <div className="flex flex-wrap gap-2">
        {ICON_BUTTON_VARIANTS.map((variant) => (
          <IconButton key={variant} variant={variant} icon="pencil" label={`Editar (${variant})`} />
        ))}
        <IconButton icon="trash" label="Apagar (desabilitado)" disabled />
        <IconButton icon="plus" label="Somando" loading />
      </div>
    </ThemeMatrix>
  ),
});
