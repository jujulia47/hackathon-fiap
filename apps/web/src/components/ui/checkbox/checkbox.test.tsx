import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Checkbox } from './checkbox';

describe('Checkbox', () => {
  it('is named by its label and described by its description', () => {
    render(<Checkbox label="Precisa de conferência" description="Um responsável confirma." />);
    const checkbox = screen.getByRole('checkbox', { name: 'Precisa de conferência' });
    expect(checkbox).toHaveAccessibleDescription('Um responsável confirma.');
  });

  it('clicking the label toggles it; disabled does not', async () => {
    render(
      <>
        <Checkbox label="Ativo" />
        <Checkbox label="Travado" disabled />
      </>,
    );
    await userEvent.click(screen.getByText('Ativo'));
    expect(screen.getByRole('checkbox', { name: 'Ativo' })).toBeChecked();
    await userEvent.click(screen.getByText('Travado'));
    expect(screen.getByRole('checkbox', { name: 'Travado' })).not.toBeChecked();
  });
});
