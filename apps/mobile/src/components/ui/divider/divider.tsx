import { View } from 'react-native';

import { useTheme } from '@/theme/theme-provider';

/**
 * Thin line in the line color between the items of a list inside a card: the items never get boxes
 * of their own (no box inside a box).
 */
export function Divider() {
  const theme = useTheme();
  return (
    <View
      testID="divider"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: theme.borderWidth['border-thin'], backgroundColor: theme.colors.line, alignSelf: 'stretch' }}
    />
  );
}
