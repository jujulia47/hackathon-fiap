import type { ColorName } from '@hackathon/tokens';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { ICONS, type IconName } from '@/components/icons/icon-data';
import { useTheme } from '@/theme/theme-provider';

export type IconSize = 'icon-sm' | 'icon-md' | 'icon-lg';

export type IconProps = {
  name: IconName;
  size?: IconSize;
  color?: ColorName;
  /**
   * Accessible name, for an icon shown alone. Without it the icon is decorative and hidden from
   * screen readers (the text next to it says what it means).
   */
  label?: string;
  testID?: string;
};

/** A Design System icon: 2px stroke on a 24×24 grid, sized and colored by tokens. */
export function Icon({ name, size = 'icon-md', color = 'ink', label, testID }: IconProps) {
  const theme = useTheme();
  const side = theme.size[size];
  const accessibility = label
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label }
    : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
  return (
    <View {...accessibility} testID={testID}>
      <Svg
        width={side}
        height={side}
        viewBox="0 0 24 24"
        fill="none"
        stroke={theme.colors[color]}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ICONS[name].map((shape, index) =>
          shape.kind === 'path' ? (
            <Path key={index} d={shape.d} />
          ) : (
            <Circle key={index} cx={shape.cx} cy={shape.cy} r={shape.r} />
          ),
        )}
      </Svg>
    </View>
  );
}
