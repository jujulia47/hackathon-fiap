import type { ColorName } from '@hackathon/tokens';
import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useReducedMotion, useTheme } from '@/theme/theme-provider';

// Ring on a 24×24 grid with the same 2px stroke as the icons; three quarters drawn, one open.
const RADIUS = 9;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

type SpinnerProps = {
  size?: 'icon-md' | 'icon-lg';
  color?: ColorName;
};

/** Turning ring for "working on it", one turn per duration-spinner (800ms). Decorative: the text next to it says what is loading. Stops under reduced motion. */
export function Spinner({ size = 'icon-md', color = 'ink' }: SpinnerProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const [turn] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reducedMotion) {
      turn.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(turn, { toValue: 1, duration: theme.durations['duration-spinner'], easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, turn, theme.durations]);

  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const side = theme.size[size];
  return (
    <Animated.View
      testID="spinner"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: side, height: side, transform: [{ rotate }] }}
    >
      <Svg width={side} height={side} viewBox="0 0 24 24" fill="none">
        <Circle
          cx={12}
          cy={12}
          r={RADIUS}
          stroke={theme.colors[color]}
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray={`${CIRCUMFERENCE * 0.75} ${CIRCUMFERENCE}`}
        />
      </Svg>
    </Animated.View>
  );
}
