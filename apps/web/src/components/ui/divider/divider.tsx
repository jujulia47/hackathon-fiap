import { cx } from '@/components/ui/class-names';

/** A 1px line between parts of a card. Decorative: the structure (headings, lists) carries the meaning. */
export function Divider({ className }: { className?: string }) {
  return <hr aria-hidden="true" className={cx('h-border-thin w-full shrink-0 border-0 bg-line', className)} />;
}

/**
 * Classes of the items of a list inside a card: a line between items instead of a box around each
 * one (never a box inside a box).
 */
export const dividedItem = 'not-first:border-t-thin not-first:border-line';
