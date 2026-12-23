import { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/theme/theme-provider';

export type ToggleProps = {
  label: string;
  /** Short text under the label; read after the name. */
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
};

/**
 * On/off switch with immediate effect. The whole row (track, label and description) is one switch.
 * On: forest track and a check on the thumb, so the state never depends on color or position alone.
 */
export function Toggle({ label, description, value, onValueChange, disabled = false, testID }: ToggleProps) {
  const theme = useTheme();
  const border = theme.borderWidth['border-thick'];
  const thumb = theme.size['icon-md'];
  const trackHeight = theme.size['control-sm'];
  // The thumb sits in the track with equal space around it and travels space-4.
  const inset = (trackHeight - 2 * border - thumb) / 2;
  const travel = theme.spacing['space-4'];
  const trackWidth = 2 * border + 2 * inset + thumb + travel;

  // A stable Animated value for the thumb's position (useState keeps it across renders).
  const [offset] = useState(() => new Animated.Value(value ? travel : 0));
  useEffect(() => {
    // duration-fast is 0 under reduced motion: the thumb jumps.
    Animated.timing(offset, {
      toValue: value ? travel : 0,
      duration: theme.durations['duration-fast'],
      useNativeDriver: true,
    }).start();
  }, [value, travel, offset, theme.durations]);

  const trackColor = value && !disabled ? 'forest' : 'surface-sunken';
  const trackBorder = disabled ? 'line' : value ? 'forest' : 'line-strong';

  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing['space-3'],
        minHeight: theme.size['tap-target'],
      }}
    >
      <View
        style={{
          width: trackWidth,
          height: trackHeight,
          justifyContent: 'center',
          paddingHorizontal: inset,
          borderRadius: theme.radius['radius-pill'],
          borderWidth: border,
          borderColor: theme.colors[trackBorder],
          backgroundColor: theme.colors[trackColor],
        }}
      >
        <Animated.View
          style={{
            width: thumb,
            height: thumb,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: theme.radius['radius-pill'],
            backgroundColor: theme.colors[value && !disabled ? 'on-forest' : disabled ? 'line' : 'line-strong'],
            transform: [{ translateX: offset }],
          }}
        >
          {value ? <Icon name="check" size="icon-sm" color={disabled ? 'ink-muted' : 'forest'} testID="toggle-check" /> : null}
        </Animated.View>
      </View>
      <View style={{ flex: 1, gap: theme.spacing['space-1'] }}>
        <Text variant="body" color={disabled ? 'ink-muted' : 'ink'}>
          {label}
        </Text>
        {description ? (
          <Text variant="caption" color="ink-muted">
            {description}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
