import Link from 'next/link';
import type { ReactNode } from 'react';
import { cx } from '@/components/ui/class-names';
import { Heading, type HeadingLevel } from '@/components/ui/heading';

interface CardBase {
  /** Heading level of the title, so the card fits the page outline. Defaults to 2. */
  headingLevel?: HeadingLevel;
  description?: ReactNode;
  className?: string;
  children?: ReactNode;
}

interface StaticCardProps extends CardBase {
  /** sunken: a recessed area (surface-sunken), such as a summary inside a page section. */
  variant?: 'default' | 'sunken';
  title?: ReactNode;
  /** Buttons or links at the bottom of the card. */
  actions?: ReactNode;
}

/**
 * The whole card is one link (href) or one button (onClick). Its title names it, so it is required,
 * and there are no actions: nothing interactive may sit inside another interactive element.
 */
type InteractiveCardProps = CardBase & {
  variant: 'interactive';
  title: ReactNode;
  actions?: never;
} & ({ href: string; onClick?: never } | { onClick: () => void; href?: never });

export type CardProps = StaticCardProps | InteractiveCardProps;

/**
 * The card surface alone, for a piece that must be another element (a <section>, an <li>): the same
 * border, radius, padding and background as Card.
 */
export const cardSurface = 'rounded-lg border-thin border-line bg-surface-card p-4 text-ink';

/** The sunken card surface (variant sunken): the same piece, recessed. */
export const cardSunkenSurface = 'rounded-lg border-thin border-line bg-surface-sunken p-4 text-ink';

/** The hover of an interactive card, for a <button> drawn with cardSurface: the border turns line-strong. */
export const cardHover = 'transition duration-fast hover:border-line-strong reduced-motion:transition-none';

/**
 * The piece of a screen (docs/design-system/components/Card): surface-card, a 1px line border,
 * radius-lg, padding space-4, title in title-md. Borders, not shadows. Never a box inside a box: a
 * list inside a card is split by Dividers, not by more cards.
 */
export function Card(props: CardProps) {
  const { headingLevel = 2, title, description, className, children } = props;
  const interactive = props.variant === 'interactive';

  // Interactive: the title holds the only link or button, and its ::after covers the whole card
  // (stretched link), so the card is clickable while the heading keeps its meaning.
  const stretched = 'after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none';
  let titleContent: ReactNode = title;
  if (props.variant === 'interactive') {
    titleContent =
      props.href !== undefined ? (
        <Link href={props.href} className={stretched}>
          {title}
        </Link>
      ) : (
        <button type="button" onClick={props.onClick} className={cx('text-left', stretched)}>
          {title}
        </button>
      );
  }

  return (
    <div
      className={cx(
        'flex flex-col gap-4',
        props.variant === 'sunken' ? cardSunkenSurface : cardSurface,
        interactive &&
          cx('relative', cardHover) +
            ' has-focus-visible:outline-thick has-focus-visible:outline-offset-thick has-focus-visible:outline-focus',
        className,
      )}
    >
      {title ? (
        <Heading level={headingLevel} className="font-display text-title-md">
          {titleContent}
        </Heading>
      ) : null}
      {description ? <p className="text-body text-ink-muted">{description}</p> : null}
      {children}
      {props.variant !== 'interactive' && props.actions ? (
        <div className="flex flex-wrap gap-2">{props.actions}</div>
      ) : null}
    </div>
  );
}
