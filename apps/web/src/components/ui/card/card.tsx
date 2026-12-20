import Link from 'next/link';
import type { ReactNode } from 'react';
import { cx } from '@/components/ui/class-names';
import { Heading, type HeadingLevel } from '@/components/ui/heading';

export const CARD_SIZES = ['md', 'sm'] as const;
export type CardSize = (typeof CARD_SIZES)[number];

interface CardBase {
  size?: CardSize;
  /** Heading level of the title, so the card fits the page outline. Defaults to 2. */
  headingLevel?: HeadingLevel;
  description?: ReactNode;
  className?: string;
  children?: ReactNode;
}

interface StaticCardProps extends CardBase {
  variant?: 'default';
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

// Areas are told apart by background: surface-card on surface-page, no border and no shadow.
// surface-edge draws a line edge only in the high contrast themes, where the two surfaces match.
const SIZE_CLASSES: Record<CardSize, { box: string; title: string }> = {
  md: { box: 'gap-4 p-6', title: 'font-display text-title-md' },
  sm: { box: 'gap-2 p-4', title: 'text-label' },
};

/** Surface for a block of content: optional title, description, body and actions. */
export function Card(props: CardProps) {
  const { size = 'md', headingLevel = 2, title, description, className, children } = props;
  const sizeClasses = SIZE_CLASSES[size];
  const interactive = props.variant === 'interactive';

  // Interactive: the title holds the only link or button, and its ::after covers the whole card
  // (stretched link), so the card is clickable while the heading keeps its meaning.
  const stretched = 'after:absolute after:inset-0 after:rounded-md focus-visible:outline-none';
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
        'flex flex-col rounded-md bg-surface-card text-ink surface-edge',
        sizeClasses.box,
        interactive &&
          'group relative transition duration-fast hover:bg-surface-sunken reduced-motion:transition-none ' +
            'has-focus-visible:outline-thick has-focus-visible:outline-offset-thick has-focus-visible:outline-focus',
        className,
      )}
    >
      {title ? (
        <Heading level={headingLevel} className={cx(sizeClasses.title, interactive && 'group-hover:underline')}>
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
