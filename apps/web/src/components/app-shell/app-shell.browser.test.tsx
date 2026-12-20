import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { AppShell } from './app-shell';

vi.mock('next/navigation', () => ({ usePathname: () => '/tasks' }));

describe('AppShell on a phone', () => {
  it('Menu opens the navigation in a dialog; Esc closes it and focus returns to Menu', async () => {
    await page.viewport(390, 844);
    render(
      <AppShell familyName="Família Souza" user={{ name: 'Ana Souza' }} signOutAction={vi.fn()}>
        <h1>Tarefas</h1>
      </AppShell>,
    );
    const menu = screen.getByRole('button', { name: 'Menu' });
    await userEvent.click(menu);
    const dialog = screen.getByRole('dialog', { name: 'Menu' });
    expect(menu).toHaveAttribute('aria-expanded', 'true');
    const nav = screen.getAllByRole('navigation', { name: 'Principal' }).find((element) => dialog.contains(element));
    expect(nav?.querySelector('[aria-current="page"]')).toHaveTextContent('Tarefas');

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(menu).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(menu);
  });
});
