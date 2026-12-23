import type { IconName } from '@/components/icons';
import { messages } from '@/messages/pt-BR';

export type NavKey = keyof typeof messages.appShell.items;

export interface NavItem {
  key: NavKey;
  href: string;
  icon: IconName;
}

// Routes of the guardians' area. Only /dashboard exists so far; the block creates the others.
export const NAV_ITEMS: readonly NavItem[] = [
  { key: 'dashboard', href: '/dashboard', icon: 'house' },
  { key: 'confirmations', href: '/confirmations', icon: 'stamp' },
  { key: 'tasks', href: '/tasks', icon: 'list' },
  { key: 'calendar', href: '/calendar', icon: 'calendar' },
  { key: 'children', href: '/children', icon: 'child' },
  { key: 'experiences', href: '/experiences', icon: 'sparkle' },
  { key: 'alerts', href: '/alerts', icon: 'bell' },
  { key: 'family', href: '/family', icon: 'family' },
];

export const ACCOUNT_HREF = '/account';

/** The item is the current page, or a page inside it (/tasks/123 is under Tarefas). */
export function isCurrent(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
