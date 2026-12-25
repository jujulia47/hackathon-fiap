import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ErrorSummary } from './error-summary';

describe('ErrorSummary', () => {
  it('renders nothing without errors', () => {
    const { container } = render(<ErrorSummary items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('is an alert whose field errors link to (and focus) their fields', async () => {
    render(
      <>
        <ErrorSummary items={[{ message: 'Escreva o nome.', fieldId: 'name' }, { message: 'Erro geral.' }]} />
        <fieldset id="color">
          <input type="radio" name="c" aria-label="Ouro" />
        </fieldset>
        <input id="name" aria-label="Nome" />
      </>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Corrija para continuar:');
    expect(screen.getByText('Erro geral.').closest('a')).toBeNull();
    await userEvent.click(screen.getByRole('link', { name: 'Escreva o nome.' }));
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveFocus();
  });

  it('focuses the chosen option of a group, or the first one when none is chosen', async () => {
    render(
      <>
        <ErrorSummary items={[{ message: 'Escolha uma cor.', fieldId: 'color' }, { message: 'Escolha o modo.', fieldId: 'mode' }]} />
        <fieldset id="color">
          <input type="radio" name="c" aria-label="Terracota" />
          <input type="radio" name="c" aria-label="Ouro" defaultChecked />
        </fieldset>
        <fieldset id="mode">
          <input type="radio" name="m" aria-label="Criança" />
          <input type="radio" name="m" aria-label="Adolescente" />
        </fieldset>
      </>,
    );
    await userEvent.click(screen.getByRole('link', { name: 'Escolha uma cor.' }));
    expect(screen.getByRole('radio', { name: 'Ouro' })).toHaveFocus();
    await userEvent.click(screen.getByRole('link', { name: 'Escolha o modo.' }));
    expect(screen.getByRole('radio', { name: 'Criança' })).toHaveFocus();
  });
});
