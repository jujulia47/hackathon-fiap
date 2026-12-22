import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MonthYearField, type MonthYear } from './month-year-field';

function Harness({ onChange, error }: { onChange?: (value: MonthYear) => void; error?: string }) {
  const [value, setValue] = useState<MonthYear>({ month: null, year: null });
  return (
    <MonthYearField
      legend="Mês e ano de nascimento"
      fromYear={2026}
      toYear={2008}
      value={value}
      error={error}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

describe('MonthYearField', () => {
  it('groups a month and a year select under the legend', () => {
    render(<Harness />);
    const group = screen.getByRole('group', { name: 'Mês e ano de nascimento' });
    expect(group).toContainElement(screen.getByRole('combobox', { name: 'Mês' }));
    expect(group).toContainElement(screen.getByRole('combobox', { name: 'Ano' }));
  });

  it('lists the 12 months and the years from the most recent', () => {
    render(<Harness />);
    const months = screen.getByRole('combobox', { name: 'Mês' }).querySelectorAll('option:not([disabled])');
    expect(months).toHaveLength(12);
    expect(months[0]).toHaveTextContent('Janeiro');
    const years = screen.getByRole('combobox', { name: 'Ano' }).querySelectorAll('option:not([disabled])');
    expect(years).toHaveLength(19);
    expect(years[0]).toHaveTextContent('2026');
    expect(years[18]).toHaveTextContent('2008');
  });

  it('reports the month and the year as numbers', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Mês' }), 'Março');
    expect(onChange).toHaveBeenLastCalledWith({ month: 3, year: null });
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Ano' }), '2018');
    expect(onChange).toHaveBeenLastCalledWith({ month: 3, year: 2018 });
  });

  it('shows the error once, for the group, and marks both selects invalid', () => {
    render(<Harness error="O mês de nascimento não pode estar no futuro." />);
    expect(screen.getByRole('group')).toHaveAccessibleDescription(/não pode estar no futuro/);
    expect(screen.getAllByText(/não pode estar no futuro/)).toHaveLength(1);
    expect(screen.getByRole('combobox', { name: 'Mês' })).toBeInvalid();
    expect(screen.getByRole('combobox', { name: 'Ano' })).toBeInvalid();
  });
});
