import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { PasswordField } from './password-field';

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'UI/PasswordField',
  component: PasswordField,
  tags: ['autodocs'],
  args: { label: 'Senha', name: 'password', autoComplete: 'new-password' },
});

export const Default = meta.story({});
export const WithHint = meta.story({ args: { hint: 'Use pelo menos 8 caracteres.' } });
export const WithError = meta.story({ args: { error: 'A senha precisa ter pelo menos 8 caracteres.' } });
export const Visible = meta.story({
  name: 'Senha visível',
  args: { defaultValue: 'uma frase longa' },
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole('button', { name: 'Mostrar senha' });
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas.getByLabelText('Senha', { selector: 'input' })).toHaveAttribute('type', 'text');
  },
});
export const Hover = meta.story({ parameters: { pseudo: { hover: true } } });
export const Focus = meta.story({ name: 'Foco', parameters: { pseudo: { focusVisible: true } } });
export const Disabled = meta.story({ args: { disabled: true } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <PasswordField label="Senha" autoComplete="current-password" />
      <PasswordField label="Com dica" autoComplete="new-password" hint="Use pelo menos 8 caracteres." />
      <PasswordField label="Com erro" autoComplete="new-password" error="A senha precisa ter pelo menos 8 caracteres." />
      <PasswordField label="Desabilitado" autoComplete="current-password" disabled />
    </ThemeMatrix>
  ),
});
