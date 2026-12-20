import { render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { Dialog, type DialogOwnProps, type DialogProps } from './dialog';

type HarnessProps = DialogOwnProps & { onClose?: () => void };

/** A button that opens the dialog, as a screen would use it. */
function Harness({ onClose, ...props }: HarnessProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      <Dialog
        {...(props as DialogProps)}
        open={open}
        onClose={() => {
          setOpen(false);
          onClose?.();
        }}
      />
    </>
  );
}

const dialog = () => screen.getByRole('dialog', { hidden: true }) as HTMLDialogElement;

describe('Dialog', () => {
  it('opens as a modal named by its title and described by its description', async () => {
    render(<Harness title="Excluir tarefa" description="A tarefa sai da rotina." />);
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(dialog().open).toBe(true);
    expect(dialog().matches(':modal')).toBe(true);
    expect(screen.getByRole('dialog', { name: 'Excluir tarefa' })).toHaveAccessibleDescription(
      'A tarefa sai da rotina.',
    );
  });

  it('Esc closes it and focus goes back to the button that opened it', async () => {
    const onClose = vi.fn();
    render(<Harness title="Detalhes" onClose={onClose} />);
    const opener = screen.getByRole('button', { name: 'Abrir' });
    await userEvent.click(opener);
    expect(dialog().open).toBe(true);

    await userEvent.keyboard('{Escape}');
    expect(dialog().open).toBe(false);
    expect(onClose).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(opener);
  });

  it('the close button has a name, closes it and returns focus', async () => {
    render(<Harness title="Detalhes" />);
    const opener = screen.getByRole('button', { name: 'Abrir' });
    await userEvent.click(opener);
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(dialog().open).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it('confirm: Cancelar closes; the main action calls onConfirm', async () => {
    const onConfirm = vi.fn();
    render(<Harness variant="confirm" title="Salvar?" confirmLabel="Salvar" onConfirm={onConfirm} />);
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(dialog().open).toBe(false);
  });

  it('destructive confirm: focus starts on Cancelar and the main action is danger', async () => {
    render(
      <Harness variant="confirm" destructive title="Excluir?" confirmLabel="Excluir" onConfirm={() => undefined} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('button', { name: 'Excluir' })).toHaveClass('text-error');
  });
});
