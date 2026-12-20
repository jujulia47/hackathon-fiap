import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Select } from './select';

const options = (
  <>
    <option value="morning">Manhã</option>
    <option value="evening">Noite</option>
  </>
);

describe('Select', () => {
  it('starts on the placeholder, which cannot be picked again', async () => {
    render(
      <Select label="Período" placeholder="Escolha um período">
        {options}
      </Select>,
    );
    const select = screen.getByRole('combobox', { name: 'Período' });
    expect(select).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Escolha um período' })).toBeDisabled();
    await userEvent.selectOptions(select, 'evening');
    expect(select).toHaveValue('evening');
  });

  it('an error sets aria-invalid and links the message', () => {
    render(
      <Select id="period" label="Período" error="Escolha um período.">
        {options}
      </Select>,
    );
    const select = screen.getByRole('combobox', { name: 'Período' });
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(select).toHaveAttribute('aria-describedby', 'period-errors');
  });
});
