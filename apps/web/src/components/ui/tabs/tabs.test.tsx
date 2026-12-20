import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Tabs } from './tabs';

const items = [
  { id: 'all', label: 'Todos', panel: 'Painel de todos' },
  { id: 'ana', label: 'Ana', panel: 'Painel da Ana' },
  { id: 'leo', label: 'Leo', panel: 'Painel do Leo' },
];

const tab = (name: string) => screen.getByRole('tab', { name });

describe('Tabs', () => {
  it('links each tab to its panel; only the selected panel shows', () => {
    render(<Tabs label="Filho" items={items} />);
    expect(screen.getByRole('tablist', { name: 'Filho' })).toBeInTheDocument();
    expect(tab('Todos')).toHaveAttribute('aria-selected', 'true');
    const panel = screen.getByRole('tabpanel', { name: 'Todos' });
    expect(tab('Todos')).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveTextContent('Painel de todos');
    expect(screen.queryByRole('tabpanel', { name: 'Ana' })).not.toBeInTheDocument();
  });

  it('arrows move and select, wrapping around; only the selected tab is tabbable', async () => {
    const onValueChange = vi.fn();
    render(<Tabs label="Filho" items={items} onValueChange={onValueChange} />);
    await userEvent.tab();
    expect(tab('Todos')).toHaveFocus();

    await userEvent.keyboard('{ArrowRight}');
    expect(tab('Ana')).toHaveFocus();
    expect(tab('Ana')).toHaveAttribute('aria-selected', 'true');
    expect(tab('Ana')).toHaveAttribute('tabindex', '0');
    expect(tab('Todos')).toHaveAttribute('tabindex', '-1');

    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(tab('Leo')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(tab('Todos')).toHaveFocus();
    expect(onValueChange.mock.calls).toEqual([['ana'], ['all'], ['leo'], ['all']]);
  });

  it('Home and End go to the first and the last tab', async () => {
    render(<Tabs label="Período" items={items} defaultValue="ana" />);
    tab('Ana').focus();
    await userEvent.keyboard('{End}');
    expect(tab('Leo')).toHaveFocus();
    expect(tab('Leo')).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Home}');
    expect(tab('Todos')).toHaveFocus();
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Painel de todos');
  });
});
