import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';

import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useReducedMotion, useTheme } from '@/theme/theme-provider';

export type LoadingStateProps = {
  /** skeleton: blocks in the shape of the content; indicator: spinner and text, for short screens. */
  variant?: 'skeleton' | 'indicator';
  /** What is loading ("Carregando tarefas"); read by screen readers, and shown by the indicator. */
  label?: string;
  /** Skeleton lines. */
  lines?: number;
};

// Widths of the skeleton lines, repeating: a block of text, not one solid box.
const LINE_WIDTHS = ['100%', '83%', '66%'] as const;

/** Loading: a slow glow on the skeleton, or a turning spinner; both stop under reduced motion. */
export function LoadingState({ variant = 'skeleton', label = messages.ui.loading, lines = 3 }: LoadingStateProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const [glow] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (variant !== 'skeleton' || reducedMotion) {
      glow.setValue(1);
      return;
    }
    // The glow of the design system (1.6s, duration-shimmer): half the cycle down, half back up.
    const half = theme.durations['duration-shimmer'] / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: theme.opacity['opacity-disabled'], duration: half, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 1, duration: half, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [variant, reducedMotion, glow, theme.durations, theme.opacity]);

  if (variant === 'indicator') {
    return (
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={label}
        accessibilityState={{ busy: true }}
        accessibilityLiveRegion="polite"
        style={{ alignItems: 'center', gap: theme.spacing['space-3'], padding: theme.spacing['space-6'] }}
      >
        <Spinner size="icon-lg" color="ink-muted" />
        <Text variant="body" color="ink-muted">
          {label}
        </Text>
      </View>
    );
  }

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      accessibilityLiveRegion="polite"
      style={{ gap: theme.spacing['space-3'] }}
    >
      {Array.from({ length: lines }, (_, index) => (
        <Animated.View
          key={index}
          testID="skeleton-line"
          style={{
            height: theme.spacing['space-4'],
            width: LINE_WIDTHS[index % LINE_WIDTHS.length],
            borderRadius: theme.radius['radius-sm'],
            backgroundColor: theme.colors['surface-sunken'],
            opacity: glow,
          }}
        />
      ))}
    </View>
  );
}
