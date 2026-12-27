import preview from '#.storybook/preview';
import { expect, fn, within } from 'storybook/test';
import { Card } from '@/components/ui/card';
import { AppShell } from './app-shell';

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'Layout/AppShell',
  component: AppShell,
  args: {
    familyName: 'Família Souza',
    user: { name: 'Marina Souza', avatarColor: 'forest' },
    signOutAction: fn(),
    counts: { confirmations: 2, alerts: 3 },
    children: (
      <>
        <h1 className="font-display text-title-xl">Olá, Marina</h1>
        <Card title="Hoje" description="3 tarefas para confirmar." />
      </>
    ),
  },
  parameters: {
    layout: 'fullscreen',
    nextjs: { appDirectory: true, navigation: { pathname: '/dashboard' } },
  },
});

export const Desktop = meta.story({ globals: { viewport: { value: 'desktop', isRotated: false } } });

export const Mobile = meta.story({
  name: 'Celular',
  globals: { viewport: { value: 'mobile1', isRotated: false } },
});

export const MobileMenuOpen = meta.story({
  name: 'Celular com o menu aberto',
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Menu' }));
    const dialog = within(canvasElement.ownerDocument.body).getByRole('dialog', { name: 'Menu' });
    await expect(within(dialog).getByRole('link', { name: 'Painel' })).toHaveAttribute('aria-current', 'page');
  },
});

export const AccountMenuOpen = meta.story({
  name: 'Menu da conta aberto',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Conta de Marina Souza' }));
    await expect(canvas.getByRole('link', { name: 'Minha conta' })).toBeVisible();
  },
});

export const OtherPage = meta.story({
  name: 'Em Tarefas, sem alertas',
  args: { counts: undefined },
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: '/tasks/123' } } },
});

// A whole shell per theme (four shells on one page would repeat the landmarks and the main id).
export const AllStates = meta.story({ name: 'Todos os estados: Pergaminho', globals: { theme: 'light' } });
export const AllStatesDark = meta.story({ name: 'Todos os estados: Noite', globals: { theme: 'dark' } });
export const AllStatesContrastLight = meta.story({
  name: 'Todos os estados: Alto contraste claro',
  globals: { theme: 'contrast-light' },
});
export const AllStatesContrastDark = meta.story({
  name: 'Todos os estados: Alto contraste escuro',
  globals: { theme: 'contrast-dark' },
});
