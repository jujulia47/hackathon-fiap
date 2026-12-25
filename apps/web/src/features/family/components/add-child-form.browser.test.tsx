import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import { AddChildForm } from './add-child-form';

const text = messages.childForm;

function renderForm(onCancel = vi.fn()) {
  const calls = vi.fn();
  render(
    <FakeProviders onCall={calls}>
      <AddChildForm timeZone="America/Sao_Paulo" onAdded={() => {}} onCancel={onCancel} />
    </FakeProviders>,
  );
  return { onCancel, calls };
}

describe('AddChildForm: Cancelar', () => {
  it('asks before discarding what was typed; "Continuar preenchendo" keeps it', async () => {
    const { onCancel } = renderForm();
    await userEvent.type(screen.getByLabelText(text.name), 'Luísa');
    await userEvent.click(screen.getByRole('button', { name: text.cancel }));

    const dialog = await screen.findByRole('dialog', { name: text.discard.title });
    expect(dialog).toHaveAccessibleDescription(text.discard.description);
    await userEvent.click(screen.getByRole('button', { name: text.discard.stay }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByLabelText(text.name)).toHaveValue('Luísa');
  });

  it('"Descartar" empties the form and closes it without saving', async () => {
    const { onCancel, calls } = renderForm();
    await userEvent.click(screen.getByRole('radio', { name: messages.ui.avatarColors.gold }));
    await userEvent.click(screen.getByRole('button', { name: text.cancel }));
    await userEvent.click(await screen.findByRole('button', { name: text.discard.confirm }));
    await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(1));
    expect(calls).not.toHaveBeenCalled();
  });
});
