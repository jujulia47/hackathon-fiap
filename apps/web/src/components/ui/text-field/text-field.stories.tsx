import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { TextField } from './text-field';

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'UI/TextField',
  component: TextField,
  tags: ['autodocs'],
  args: { label: 'Nome da tarefa', name: 'title' },
});

export const Default = meta.story({});
export const WithHint = meta.story({ args: { hint: 'Use um verbo: "Preparar a mochila".' } });
export const WithError = meta.story({
  args: { defaultValue: 'x', error: 'Escreva pelo menos 3 letras.' },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox', { name: 'Nome da tarefa' });
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAccessibleDescription(/Escreva pelo menos 3 letras/);
  },
});
export const SeveralErrors = meta.story({
  args: { error: ['Escreva pelo menos 3 letras.', 'Não use só números.'] },
});
export const WithCounter = meta.story({
  args: { maxLength: 40, showCount: true, defaultValue: 'Regar' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox'), ' as plantas');
    await expect(canvas.getByText('16 de 40 caracteres')).toBeInTheDocument();
  },
});
export const Hover = meta.story({ parameters: { pseudo: { hover: true } } });
export const Focus = meta.story({ name: 'Foco', parameters: { pseudo: { focusVisible: true } } });
export const Disabled = meta.story({ args: { disabled: true, defaultValue: 'Regar as plantas' } });
export const ReadOnly = meta.story({ args: { readOnly: true, defaultValue: 'Regar as plantas' } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <TextField label="Nome da tarefa" />
      <TextField label="Com dica" hint="Use um verbo." />
      <TextField label="Com erro" defaultValue="x" error="Escreva pelo menos 3 letras." />
      <TextField label="Com contador" maxLength={40} showCount defaultValue="Regar" />
      <TextField label="Desabilitado" disabled defaultValue="Regar as plantas" />
      <TextField label="Somente leitura" readOnly defaultValue="Regar as plantas" />
    </ThemeMatrix>
  ),
});
