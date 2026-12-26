import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { TextArea } from './text-area';

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'UI/TextArea',
  component: TextArea,
  tags: ['autodocs'],
  args: { label: 'O que precisa ajustar?', name: 'note' },
});

export const Default = meta.story({});
export const WithHint = meta.story({ args: { hint: 'A criança lê esta nota.' } });
export const WithError = meta.story({
  args: { error: 'Escreva o que precisa ajustar.' },
  play: async ({ canvas }) => {
    const field = canvas.getByRole('textbox', { name: 'O que precisa ajustar?' });
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveAccessibleDescription(/Escreva o que precisa ajustar/);
  },
});
export const WithCounter = meta.story({
  args: { maxLength: 280, showCount: true, defaultValue: 'Faltou guardar' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox'), ' o tênis');
    await expect(canvas.getByText('22 de 280 caracteres')).toBeInTheDocument();
  },
});
export const Hover = meta.story({ parameters: { pseudo: { hover: true } } });
export const Focus = meta.story({ name: 'Foco', parameters: { pseudo: { focusVisible: true } } });
export const Disabled = meta.story({ args: { disabled: true, defaultValue: 'Faltou guardar o tênis.' } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <TextArea label="Nota" />
      <TextArea label="Com dica" hint="A criança lê esta nota." />
      <TextArea label="Com erro" error="Escreva o que precisa ajustar." />
      <TextArea label="Com contador" maxLength={280} showCount defaultValue="Faltou guardar o tênis." />
      <TextArea label="Desabilitado" disabled defaultValue="Faltou guardar o tênis." />
    </ThemeMatrix>
  ),
});
