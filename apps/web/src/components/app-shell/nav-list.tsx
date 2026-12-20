'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { focusRing } from '@/components/interactive-styles';
import { messages } from '@/messages/pt-BR';
import { cx } from '@/components/ui/class-names';
import { NAV_ITEMS, isCurrent } from './nav-items';

export interface NavListProps {
  /** Unread alerts: a number next to Alertas, read as "n alertas não lidos". */
  unreadAlerts?: number;
  /** Called when a link is followed (the mobile menu closes). */
  onNavigate?: () => void;
}

/**
 * Links of the guardians' area. The current page gets aria-current="page", the card background and
 * a primary bar on its left (not color alone).
 */
export function NavList({ unreadAlerts = 0, onNavigate }: NavListProps) {
  const pathname = usePathname();
  const labels = messages.appShell.items;

  return (
    <ul className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ key, href, icon: Icon }) => {
        const current = isCurrent(pathname, href);
        const count = key === 'alerts' && unreadAlerts > 0 ? unreadAlerts : null;
        return (
          <li key={key}>
            <Link
              href={href}
              aria-current={current ? 'page' : undefined}
              onClick={onNavigate}
              className={cx(
                'relative flex min-h-tap-target items-center gap-3 rounded-md px-3 text-label',
                current
                  ? 'bg-surface-card text-ink before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-pill before:bg-primary'
                  : 'text-ink-muted hover:bg-surface-card hover:text-ink',
                focusRing,
              )}
            >
              <Icon className="size-icon-md shrink-0" />
              <span className="flex-1">{labels[key]}</span>
              {count !== null ? (
                <>
                  <span aria-hidden="true" className="rounded-pill bg-primary px-2 text-caption text-on-primary">
                    {count}
                  </span>
                  <span className="sr-only">, {messages.appShell.unreadAlerts(count)}</span>
                </>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
