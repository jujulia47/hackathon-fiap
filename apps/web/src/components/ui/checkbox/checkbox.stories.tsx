import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { Checkbox } from './checkbox';

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'UI/Checkbox',
  component: Checkbox,
  tags: ['autodocs'],
  args: { label: 'Precisa de conferência', name: 'needsConfirmation' },
});

export const Default = meta.story({});
export const Checked = meta.story({ args: { defaultChecked: true } });
export const WithDescription = meta.story({
  args: { description: 'Um responsável confirma antes dos cristais entrarem.' },
});
export const ClickOnLabel = meta.story({
  name: 'Clique no rótulo',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText('Precisa de conferência'));
    await expect(canvas.getByRole('checkbox')).toBeChecked();
  },
});
export const Hover = meta.story({ parameters: { pseudo: { hover: true } } });
export const Focus = meta.story({ name: 'Foco', parameters: { pseudo: { focusVisible: true } } });
export const Disabled = meta.story({ args: { disabled: true } });
export const DisabledChecked = meta.story({ args: { disabled: true, defaultChecked: true } });
export const Indeterminate = meta.story({
  name: 'Indeterminado',
  args: { label: 'Todas as etapas', indeterminate: true },
  play: async ({ canvas }) => {
    await expect((canvas.getByRole('checkbox') as HTMLInputElement).indeterminate).toBe(true);
  },
});

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <Checkbox label="Desmarcado" />
      <Checkbox label="Marcado" defaultChecked />
      <Checkbox label="Com descrição" description="Um responsável confirma antes dos cristais entrarem." />
      <Checkbox label="Desabilitado" disabled />
      <Checkbox label="Desabilitado e marcado" disabled defaultChecked />
      <Checkbox label="Indeterminado" indeterminate />
    </ThemeMatrix>
  ),
});
