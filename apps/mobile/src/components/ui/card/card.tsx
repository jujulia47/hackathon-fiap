import type { ReactNode } from 'react';
import { Pressable, View, type PressableProps, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/theme/theme-provider';

/** Padding by size: sm space-3, md space-4 (the spec's), lg space-6 (the simple mode's spacing). */
export type CardSize = 'sm' | 'md' | 'lg';

const PADDING = { sm: 'space-3', md: 'space-4', lg: 'space-6' } as const;

type CardBase = {
  size?: CardSize;
  title?: string;
  children?: ReactNode;
};

type StaticCardProps = CardBase & {
  /**
   * default: surface-card with a thin line border (borders, not shadows). sunken: a recessed area
   * inside another card, without a border of its own (never a box inside a box).
   */
  variant?: 'default' | 'sunken';
};

/** The whole card is one target, named by its texts. Nothing pressable may sit inside it. */
type InteractiveCardProps = CardBase &
  Omit<PressableProps, 'children' | 'style' | 'accessibilityRole'> & {
    variant: 'interactive';
    title: string;
    onPress: () => void;
  };

export type CardProps = StaticCardProps | InteractiveCardProps;

/** Base surface: surface-card, the period's line border of border-thin, radius-lg, title in title-md (Fraunces). */
export function Card(props: CardProps) {
  const theme = useTheme();
  const { size = 'md', title, children } = props;

  const box: ViewStyle = {
    gap: theme.spacing['space-3'],
    padding: theme.spacing[PADDING[size]],
    borderRadius: theme.radius['radius-lg'],
    backgroundColor: theme.colors[props.variant === 'sunken' ? 'surface-sunken' : 'surface-card'],
    // sunken: only the surface edge of the high contrast themes (0 in the others).
    borderWidth: props.variant === 'sunken' ? theme.themedBorderWidth['surface-edge'] : theme.borderWidth['border-thin'],
    // The period's line (colored layer); in the dark and high contrast themes it is the line itself.
    borderColor: theme.colors[theme.ambient.line],
  };
  const heading = title ? <Text variant="title-md">{title}</Text> : null;

  if (props.variant === 'interactive') {
    const { variant: _variant, size: _size, title: _title, children: _children, ...pressable } = props;
    return (
      <Pressable
        {...pressable}
        accessibilityRole="button"
        style={({ pressed }) => [
          box,
          // Pressed: the line-strong edge (the spec's hover) and 1px down.
          pressed && {
            borderColor: theme.colors['line-strong'],
            transform: [{ translateY: theme.borderWidth['border-thin'] }],
          },
        ]}
      >
        {heading}
        {children}
      </Pressable>
    );
  }

  return (
    <View style={box}>
      {heading}
      {children}
    </View>
  );
}
