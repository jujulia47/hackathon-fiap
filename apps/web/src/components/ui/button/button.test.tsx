import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './button';

describe('Button', () => {
  it('calls onClick when it can act', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Salvar</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('while loading: aria-busy, the loading name, and clicks blocked', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Salvar
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Carregando…' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('while loading, a submit button does not send its form', async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    render(
      <form onSubmit={(event) => onSubmit(event.nativeEvent as SubmitEvent)}>
        <Button type="submit" loading loadingLabel="Entrando…">
          Entrar
        </Button>
      </form>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Entrando…' }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps the content in place (hidden) so the width does not change', () => {
    render(<Button loading>Salvar rotina</Button>);
    expect(screen.getByText('Salvar rotina').closest('span')).toHaveClass('invisible');
  });

  it('defaults to type="button"', () => {
    render(<Button>Salvar</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });
});
