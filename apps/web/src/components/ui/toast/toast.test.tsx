import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast, type ToastOptions } from './toast-provider';

function Trigger(options: ToastOptions) {
  const { show } = useToast();
  return (
    <button type="button" onClick={() => show(options)}>
      Mostrar
    </button>
  );
}

function showToast(options: ToastOptions) {
  render(
    <ToastProvider>
      <Trigger {...options} />
    </ToastProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Mostrar' }));
}

describe('Toast', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('success and info go in the polite region, errors in the assertive one', () => {
    showToast({ variant: 'success', message: 'Tarefa salva.' });
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar' }));
    const polite = screen.getByRole('status');
    const assertive = screen.getByRole('alert');
    expect(polite).toHaveAttribute('aria-live', 'polite');
    expect(assertive).toHaveAttribute('aria-live', 'assertive');
    expect(polite).toHaveTextContent('Sucesso: Tarefa salva.');
    expect(assertive).toBeEmptyDOMElement();
  });

  it('an error goes in the assertive region', () => {
    showToast({ variant: 'error', message: 'Não deu para salvar.' });
    expect(screen.getByRole('alert')).toHaveTextContent('Erro: Não deu para salvar.');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('goes away by itself after its duration', () => {
    showToast({ variant: 'info', message: 'Lembrete enviado.' });
    act(() => vi.advanceTimersByTime(4999));
    expect(screen.queryByText('Lembrete enviado.')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByText('Lembrete enviado.')).not.toBeInTheDocument();
  });

  it('pauses while focused and resumes with the time that was left', () => {
    showToast({ variant: 'info', message: 'Lembrete enviado.', duration: 5000 });
    act(() => vi.advanceTimersByTime(3000));
    const close = screen.getByRole('button', { name: 'Fechar aviso' });
    act(() => close.focus());
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByText('Lembrete enviado.')).toBeInTheDocument();

    act(() => close.blur());
    act(() => vi.advanceTimersByTime(1999));
    expect(screen.getByText('Lembrete enviado.')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByText('Lembrete enviado.')).not.toBeInTheDocument();
  });

  it('pauses while hovered', () => {
    showToast({ variant: 'success', message: 'Tarefa salva.' });
    const toast = screen.getByText('Tarefa salva.').closest('div') as HTMLElement;
    fireEvent.pointerEnter(toast);
    act(() => vi.advanceTimersByTime(20_000));
    expect(screen.getByText('Tarefa salva.')).toBeInTheDocument();
    fireEvent.pointerLeave(toast);
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByText('Tarefa salva.')).not.toBeInTheDocument();
  });

  it('the close button removes it', () => {
    showToast({ variant: 'success', message: 'Tarefa salva.' });
    fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso' }));
    expect(screen.queryByText('Tarefa salva.')).not.toBeInTheDocument();
  });
});
