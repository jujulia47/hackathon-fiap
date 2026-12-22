'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDownIcon, SignOutIcon, UserIcon } from '@/components/icons';
import { focusRing } from '@/components/interactive-styles';
import { messages } from '@/messages/pt-BR';
import { Avatar } from '@/components/ui/avatar';
import { cx } from '@/components/ui/class-names';
import { ACCOUNT_HREF } from './nav-items';

export interface AccountMenuProps {
  name: string;
  avatarColor?: string;
  /** Server Action that signs out (signOutAction of the auth feature). */
  signOutAction: () => void | Promise<void>;
}

const itemClass = cx(
  'flex min-h-tap-target w-full items-center gap-3 rounded-sm px-3 text-left text-label text-ink hover:bg-surface-sunken',
  focusRing,
);

/**
 * Disclosure with the account links: a button (aria-expanded) that shows a list of a link and a
 * sign-out button. Esc closes it and returns focus to the button; so does a click or focus outside.
 */
export function AccountMenu({ name, avatarColor, signOutAction }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const text = messages.appShell;

  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutside);
    return () => document.removeEventListener('pointerdown', closeOnOutside);
  }, [open]);

  return (
    <div
      ref={containerRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation();
          setOpen(false);
          buttonRef.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (open && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
        className={cx(
          'flex min-h-tap-target items-center gap-2 rounded-pill pr-3 pl-2 text-label text-ink hover:bg-surface-sunken',
          focusRing,
        )}
      >
        <Avatar name={name} color={avatarColor} size="sm" decorative />
        {/* Read as "Conta de <name>", which contains the visible name (hidden on small screens). */}
        <span className="sr-only">{text.accountMenu(name)}</span>
        <span aria-hidden="true" className="hidden sm:inline">
          {name}
        </span>
        <ChevronDownIcon className="size-icon-sm" />
      </button>
      <ul
        id={menuId}
        hidden={!open}
        className="absolute top-full right-0 z-40 mt-2 flex min-w-sidebar flex-col gap-1 rounded-md bg-surface-card p-2 elevation-overlay"
      >
        <li>
          <Link href={ACCOUNT_HREF} className={itemClass} onClick={() => setOpen(false)}>
            <UserIcon className="size-icon-md shrink-0" />
            {text.myAccount}
          </Link>
        </li>
        <li>
          <form action={signOutAction}>
            <button type="submit" className={itemClass}>
              <SignOutIcon className="size-icon-md shrink-0" />
              {text.signOut}
            </button>
          </form>
        </li>
      </ul>
    </div>
  );
}
