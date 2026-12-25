import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Text } from '@/components/ui/text';
import { useReducedMotion, useTheme } from '@/theme/theme-provider';

export type CelebrationProps = {
  /** "+15 cristais!" or "+15 cristais a caminho". */
  title: string;
  /** What happens next. */
  description?: string;
};

/**
 * Feedback for a completed task (docs/design-system/components/Celebration), simple variation: no
 * stamp yet, the crystals and what comes next. Enters with a short, gentle scale (duration-base);
 * with reduced motion it simply appears. No confetti, no sound. Screen readers get the whole
 * sentence at once: the focus moves to it.
 */
export function Celebration({ title, description }: CelebrationProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const [entrance] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  const ref = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    if (reducedMotion) {
      entrance.setValue(1);
      return;
    }
    const animation = Animated.timing(entrance, { toValue: 1, duration: theme.durations['duration-base'], useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [entrance, reducedMotion, theme.durations]);

  useEffect(() => {
    if (ref.current) AccessibilityInfo.sendAccessibilityEvent(ref.current, 'focus');
  }, []);

  const scale = entrance.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });
  const circle = theme.size['state-art'];
  return (
    <Animated.View
      testID="celebration"
      style={{ alignItems: 'center', gap: theme.spacing['space-3'], opacity: entrance, transform: [{ scale }] }}
    >
      <View
        style={{
          width: circle,
          height: circle,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: theme.radius['radius-pill'],
          backgroundColor: theme.colors['gold-surface'],
        }}
      >
        <Icon name="crystal" size="icon-lg" color="gold-ink" />
      </View>
      <View
        ref={ref}
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={[title, description].filter(Boolean).join(' ')}
        style={{ alignItems: 'center', gap: theme.spacing['space-2'] }}
      >
        <Text variant="title-xl" align="center">
          {title}
        </Text>
        {description ? (
          <Text variant="body-lg" align="center">
            {description}
          </Text>
        ) : null}
      </View>
    </Animated.View>
  );
}
