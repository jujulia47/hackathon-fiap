import type { ComponentProps } from 'react';

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface HeadingProps extends ComponentProps<'h2'> {
  /** The heading level that fits the page's outline. The look comes from className. */
  level: HeadingLevel;
}

/** A heading whose level is chosen by the screen, so components fit any page hierarchy. */
export function Heading({ level, ...rest }: HeadingProps) {
  const Tag = `h${level}` as const;
  return <Tag {...rest} />;
}
