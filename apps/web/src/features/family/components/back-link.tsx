import Link from 'next/link';
import type { ReactNode } from 'react';
import { linkClass } from '@/components/interactive-styles';
import { cx } from '@/components/ui/class-names';

/** The link back to the previous step or list, at the top of a screen. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={cx('self-start text-body', linkClass)}>
      {children}
    </Link>
  );
}
