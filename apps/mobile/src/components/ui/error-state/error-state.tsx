import { View } from 'react-native';

import { Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

export type ErrorStateProps = {
  /** What happened, in plain words, without blaming anyone. */
  title: string;
  /** What the person can do. */
  description?: string;
  /** Shows "Tentar de novo". */
  onRetry?: () => void;
  retryLabel?: string;
};

/** A screen or area that did not load. Error color only on the icon; the rest in the normal colors. */
export function ErrorState({ title, description, onRetry, retryLabel = messages.ui.retry }: ErrorStateProps) {
  const theme = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: theme.spacing['space-3'], paddingVertical: theme.spacing['space-8'] }}>
      <Icon name="alert" size="icon-lg" color="error" />
      <Text variant="title-md" align="center">
        {title}
      </Text>
      {description ? (
        <Text variant="body" color="ink-muted" align="center">
          {description}
        </Text>
      ) : null}
      {onRetry ? (
        <Button variant="secondary" align="center" onPress={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </View>
  );
}
