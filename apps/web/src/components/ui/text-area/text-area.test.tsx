import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TextArea } from './text-area';

describe('TextArea', () => {
  it('is named by its label and described by the hint, the error and the count', async () => {
    render(<TextArea label="O que precisa ajustar?" hint="A criança lê esta nota." error="Escreva o que precisa ajustar." maxLength={280} showCount />);
    const field = screen.getByRole('textbox', { name: 'O que precisa ajustar?' });
    expect(field.tagName).toBe('TEXTAREA');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription('A criança lê esta nota. Erro: Escreva o que precisa ajustar. 0 de 280 caracteres');
    await userEvent.type(field, 'Faltou');
    expect(screen.getByText('6 de 280 caracteres')).toBeInTheDocument();
  });

  it('never takes more than maxLength', async () => {
    render(<TextArea label="Nota" maxLength={5} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Nota' }), 'abcdefgh');
    expect(screen.getByRole('textbox', { name: 'Nota' })).toHaveValue('abcde');
  });
});
