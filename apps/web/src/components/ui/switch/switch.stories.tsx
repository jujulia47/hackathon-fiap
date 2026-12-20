import preview from '#.storybook/preview';
import { expect, fn } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { Switch } from './switch';

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'UI/Switch',
  component: Switch,
  tags: ['autodocs'],
  args: { label: 'Lembretes por notificação', onCheckedChange: fn() },
});

export const Off = meta.story({});
export const On = meta.story({ args: { defaultChecked: true } });
export const WithDescription = meta.story({ args: { description: 'Avisa a criança 5 minutos antes.' } });
export const Toggle = meta.story({
  name: 'Alternar',
  play: async ({ canvas, args, userEvent }) => {
    const control = canvas.getByRole('switch', { name: 'Lembretes por notificação' });
    await userEvent.click(canvas.getByText('Lembretes por notificação'));
    await expect(control).toHaveAttribute('aria-checked', 'true');
    await expect(args.onCheckedChange).toHaveBeenCalledWith(true);
  },
});
export const Hover = meta.story({ parameters: { pseudo: { hover: true } } });
export const Focus = meta.story({ name: 'Foco', parameters: { pseudo: { focusVisible: true } } });
export const Disabled = meta.story({ args: { disabled: true } });
export const DisabledOn = meta.story({ args: { disabled: true, defaultChecked: true } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <Switch label="Desligado" />
      <Switch label="Ligado" defaultChecked />
      <Switch label="Com descrição" description="Avisa a criança 5 minutos antes." />
      <Switch label="Desabilitado" disabled />
      <Switch label="Desabilitado e ligado" disabled defaultChecked />
    </ThemeMatrix>
  ),
});
