'use client';

import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/icons';
import { messages } from '@/messages/pt-BR';
import { buttonClass, Button } from '@/components/ui/button';
import { cx } from '@/components/ui/class-names';
import { Dialog } from '@/components/ui/dialog';
import { AccountMenu, type AccountMenuProps } from './account-menu';
import { NavList, type NavCounts } from './nav-list';

export const MAIN_CONTENT_ID = 'conteudo';

export interface AppShellProps {
  /** Family name in the header. A prop for now; it will come from the family's data. */
  familyName: string;
  user: { name: string; avatarColor?: string };
  signOutAction: AccountMenuProps['signOutAction'];
  /** The counts next to Confirmações and Alertas. */
  counts?: NavCounts;
  children: ReactNode;
}

/**
 * Frame of the guardians' area: skip link, header (family, account menu), navigation and <main>.
 * The navigation is a sidebar from lg up; below it, a "Menu" button opens it in a side Dialog.
 * Breakpoint exception: lg (1024px) and sm are Tailwind's, since the Design System has no breakpoints.
 */
export function AppShell({ familyName, user, signOutAction, counts, children }: AppShellProps) {
  const pathname = usePathname();
  // The page where the mobile menu was opened: going to another page (a link, back or forward)
  // closes it without an effect.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuOpen = menuOpenOn === pathname;
  const closeMenu = () => setMenuOpenOn(null);
  const text = messages.appShell;

  return (
    <div className="flex min-h-dvh flex-col bg-surface-page text-ink">
      <a
        href={`#${MAIN_CONTENT_ID}`}
        className={cx(
          'sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50',
          buttonClass({ variant: 'secondary' }),
        )}
      >
        {text.skipToContent}
      </a>
      <header className="flex items-center gap-4 border-b-thin border-line bg-surface-card px-4 py-2">
        <Button
          variant="ghost"
          className="lg:hidden"
          icon={<Icon name="menu" />}
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpenOn(pathname)}
        >
          {text.menuTitle}
        </Button>
        <p className="flex-1 truncate font-display text-title-md">{familyName}</p>
        <AccountMenu name={user.name} avatarColor={user.avatarColor} signOutAction={signOutAction} />
      </header>
      <div className="flex flex-1">
        <nav aria-label={text.navigation} className="hidden w-sidebar shrink-0 bg-surface-sunken p-4 lg:block">
          <NavList counts={counts} />
        </nav>
        {/* tabIndex -1: the skip link moves focus here; no ring for that programmatic focus. */}
        <main
          id={MAIN_CONTENT_ID}
          tabIndex={-1}
          className="mx-auto flex w-full max-w-content-wide flex-col gap-6 px-4 py-6 outline-none lg:px-8 lg:py-8"
        >
          {children}
        </main>
      </div>
      <Dialog variant="side" open={menuOpen} onClose={closeMenu} title={text.menuTitle}>
        <nav aria-label={text.navigation}>
          <NavList counts={counts} onNavigate={closeMenu} />
        </nav>
      </Dialog>
    </div>
  );
}
