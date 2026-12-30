import { View } from 'react-native';

import { useTheme } from '@/theme/theme-provider';

const HEIGHTS = ['space-2', 'space-3', 'space-4'] as const;

/**
 * The level in 3 steps, rising like a stair: the steps reached in forest, the others outlined. The
 * words beside them say the level (never the steps alone); decorative for TalkBack.
 */
export function SkillSteps({ step, testID }: { step: number; testID?: string }) {
  const theme = useTheme();
  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: 'row', alignItems: 'flex-end', gap: theme.spacing['space-1'] }}
    >
      {HEIGHTS.map((height, index) => {
        const reached = index < step;
        return (
          <View
            key={height}
            testID={testID ? `${testID}-${index + 1}${reached ? '-reached' : ''}` : undefined}
            style={{
              width: theme.size['icon-sm'],
              height: theme.spacing[height],
              borderRadius: theme.radius['radius-sm'],
              borderWidth: theme.borderWidth['border-thin'],
              borderColor: theme.colors[reached ? 'forest' : 'line-strong'],
              backgroundColor: reached ? theme.colors.forest : 'transparent',
            }}
          />
        );
      })}
    </View>
  );
}
