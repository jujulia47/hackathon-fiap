import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TextField } from './text-field';

describe('TextField', () => {
  it('names the input with its label and describes it with the hint', () => {
    render(<TextField label="Nome" hint="Como a família chama você." />);
    const input = screen.getByRole('textbox', { name: 'Nome' });
    expect(input).toHaveAccessibleDescription('Como a família chama você.');
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('an error sets aria-invalid and links the message with aria-describedby', () => {
    render(<TextField id="name" label="Nome" hint="Dica" error="Escreva seu nome." />);
    const input = screen.getByRole('textbox', { name: 'Nome' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'name-hint name-errors');
    expect(document.getElementById('name-errors')).toHaveTextContent('Erro: Escreva seu nome.');
  });

  it('the counter follows what is typed', async () => {
    render(<TextField label="Título" maxLength={10} showCount />);
    expect(screen.getByText('0 de 10 caracteres')).toBeInTheDocument();
    await userEvent.type(screen.getByRole('textbox'), 'Regar');
    expect(screen.getByText('5 de 10 caracteres')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription('5 de 10 caracteres');
  });

  it('passes disabled and readOnly to the input', () => {
    render(
      <>
        <TextField label="A" disabled />
        <TextField label="B" readOnly />
      </>,
    );
    expect(screen.getByRole('textbox', { name: 'A' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'B' })).toHaveAttribute('readonly');
  });
});
