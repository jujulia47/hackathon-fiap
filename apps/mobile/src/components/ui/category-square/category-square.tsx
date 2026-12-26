import type { TaskCategory } from '@hackathon/core';
import { View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { useTheme } from '@/theme/theme-provider';

export type CategorySquareProps = {
  category: TaskCategory;
  /** The task's icon, drawn in the category's ink. */
  icon: IconName;
  /** md: 48 with a 24 icon (lists); lg: 56 with a 40 icon (the "Agora" card, the task's header). */
  size?: 'md' | 'lg';
};

/**
 * The square of the task's category (colored layer): category-<key>-surface with the icon in
 * category-<key>-ink. In the high contrast themes the surface is the card's and the square gets the
 * line edge (surface-edge), so it still has a shape. Decorative: the texts beside it name the task.
 */
export function CategorySquare({ category, icon, size = 'md' }: CategorySquareProps) {
  const theme = useTheme();
  const side = theme.size[size === 'lg' ? 'tap-target-lg' : 'tap-target'];
  return (
    <View
      testID={`category-square-${category}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: side,
        height: side,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: theme.radius['radius-md'],
        backgroundColor: theme.colors[`category-${category}-surface`],
        borderWidth: theme.themedBorderWidth['surface-edge'],
        borderColor: theme.colors.line,
      }}
    >
      <Icon name={icon} size={size === 'lg' ? 'icon-lg' : 'icon-md'} color={`category-${category}-ink`} />
    </View>
  );
}
