import type { ComponentType } from 'react';
import {
  BellIcon,
  CalendarIcon,
  ChildIcon,
  ConfirmIcon,
  FamilyIcon,
  HomeIcon,
  ListIcon,
  SparkIcon,
  type IconProps,
} from '@/components/icons';
import { messages } from '@/messages/pt-BR';

export type NavKey = keyof typeof messages.appShell.items;

export interface NavItem {
  key: NavKey;
  href: string;
  icon: ComponentType<IconProps>;
}

// Routes of the guardians' area. Only /dashboard exists so far; the block creates the others.
export const NAV_ITEMS: readonly NavItem[] = [
  { key: 'dashboard', href: '/dashboard', icon: HomeIcon },
  { key: 'confirmations', href: '/confirmations', icon: ConfirmIcon },
  { key: 'tasks', href: '/tasks', icon: ListIcon },
  { key: 'calendar', href: '/calendar', icon: CalendarIcon },
  { key: 'children', href: '/children', icon: ChildIcon },
  { key: 'experiences', href: '/experiences', icon: SparkIcon },
  { key: 'alerts', href: '/alerts', icon: BellIcon },
  { key: 'family', href: '/family', icon: FamilyIcon },
];

export const ACCOUNT_HREF = '/account';

/** The item is the current page, or a page inside it (/tasks/123 is under Tarefas). */
export function isCurrent(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
