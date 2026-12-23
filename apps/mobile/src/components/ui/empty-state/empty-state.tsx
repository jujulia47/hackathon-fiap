import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/theme/theme-provider';

export type EmptyStateProps = {
  /** Simple drawing in a surface-sunken circle; decorative. */
  icon: IconName;
  title: string;
  /** What will show up here. */
  description?: string;
  /** One action to start, such as a Button. */
  action?: ReactNode;
};

/** An area with nothing yet, in a calm tone. */
export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  const theme = useTheme();
  // The circle is two tap targets wide (96), as in the spec.
  const circle = theme.size['tap-target'] * 2;
  return (
    <View
      style={{
        alignItems: 'center',
        gap: theme.spacing['space-3'],
        paddingVertical: theme.spacing['space-8'],
        paddingHorizontal: theme.spacing['space-6'],
      }}
    >
      <View
        style={{
          width: circle,
          height: circle,
          borderRadius: theme.radius['radius-pill'],
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors['surface-sunken'],
        }}
      >
        <Icon name={icon} size="icon-lg" color="ink-muted" />
      </View>
      <Text variant="title-md" align="center">
        {title}
      </Text>
      {description ? (
        <Text variant="body" color="ink-muted" align="center">
          {description}
        </Text>
      ) : null}
      {action}
    </View>
  );
}
