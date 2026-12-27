import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from './app-shell';
import { isCurrent } from './nav-items';

vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }));

function renderShell(counts?: { confirmations?: number; alerts?: number }) {
  return render(
    <AppShell familyName="Família Souza" user={{ name: 'Ana Souza' }} signOutAction={vi.fn()} counts={counts}>
      <h1>Olá</h1>
    </AppShell>,
  );
}

describe('AppShell', () => {
  it('the skip link is the first focus and points to <main id="conteudo">', async () => {
    renderShell();
    await userEvent.tab();
    const skip = screen.getByRole('link', { name: 'Pular para o conteúdo' });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute('href', '#conteudo');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'conteudo');
  });

  it('marks only the current page with aria-current="page"', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    const current = nav.querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent('Painel');
    expect(screen.getByRole('link', { name: 'Tarefas' })).toHaveAttribute('href', '/tasks');
  });

  it('the counts are a number plus text for screen readers; none for 0', () => {
    renderShell({ confirmations: 2, alerts: 3 });
    // The visible numbers are aria-hidden; the name carries the count as text.
    const alerts = screen.getByRole('link', { name: 'Alertas, 3 alertas não lidos' });
    expect(alerts).toHaveTextContent('3');
    expect(screen.getByRole('link', { name: 'Confirmações, 2 aguardando confirmação' })).toHaveTextContent('2');
  });

  it('without counts, the links are only their names', () => {
    renderShell({ confirmations: 0 });
    expect(screen.getByRole('link', { name: 'Confirmações' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Alertas' })).toBeInTheDocument();
  });

  it('account menu: opens, closes with Esc and returns focus to its button', async () => {
    renderShell();
    const button = screen.getByRole('button', { name: 'Conta de Ana Souza' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: 'Minha conta' })).not.toBeInTheDocument();

    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const account = screen.getByRole('link', { name: 'Minha conta' });
    expect(account).toHaveAttribute('href', '/account');
    expect(screen.getByRole('button', { name: 'Sair' })).toHaveAttribute('type', 'submit');

    account.focus();
    await userEvent.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('account menu: a click outside closes it', async () => {
    renderShell();
    await userEvent.click(screen.getByRole('button', { name: 'Conta de Ana Souza' }));
    await userEvent.click(screen.getByRole('heading', { name: 'Olá' }));
    expect(screen.getByRole('button', { name: 'Conta de Ana Souza' })).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('isCurrent', () => {
  it('matches the page and the pages inside it', () => {
    expect(isCurrent('/tasks', '/tasks')).toBe(true);
    expect(isCurrent('/tasks/123', '/tasks')).toBe(true);
    expect(isCurrent('/tasksx', '/tasks')).toBe(false);
  });
});
