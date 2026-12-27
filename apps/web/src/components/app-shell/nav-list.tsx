'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from '@/components/icons';
import { CountBadge } from '@/components/ui/badge';
import { focusRing } from '@/components/interactive-styles';
import { messages } from '@/messages/pt-BR';
import { cx } from '@/components/ui/class-names';
import { NAV_ITEMS, isCurrent, type NavKey } from './nav-items';

/** The items that show a count: what waits for confirmation and the unread alerts. */
export type NavCounts = Partial<Record<'confirmations' | 'alerts', number>>;

export interface NavListProps {
  /**
   * A number next to Confirmações and Alertas (none for 0), read as "3 aguardando confirmação" and
   * "3 alertas não lidos".
   */
  counts?: NavCounts;
  /** Called when a link is followed (the mobile menu closes). */
  onNavigate?: () => void;
}

/**
 * Links of the guardians' area. The current page gets aria-current="page", the card background and
 * a primary bar on its left (not color alone).
 */
export function NavList({ counts = {}, onNavigate }: NavListProps) {
  const pathname = usePathname();
  const labels = messages.appShell.items;
  const countOf = (key: NavKey) => (key === 'confirmations' || key === 'alerts' ? (counts[key] ?? 0) : 0);

  return (
    <ul className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ key, href, icon }) => {
        const current = isCurrent(pathname, href);
        const count = countOf(key) > 0 ? countOf(key) : null;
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
              <Icon name={icon} className="size-icon-md shrink-0" />
              <span className="flex-1">{labels[key]}</span>
              {count !== null ? (
                <>
                  <CountBadge count={count} />
                  <span className="sr-only">
                    , {key === 'alerts' ? messages.appShell.unreadAlerts(count) : messages.appShell.awaitingConfirmation(count)}
                  </span>
                </>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
