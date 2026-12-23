import { View } from 'react-native';

import { Icon } from '@/components/icons';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

export type CrystalChipProps = {
  amount: number;
  /** balance: spendable crystals; pending: on the way, visible but not spendable until confirmed. */
  variant?: 'balance' | 'pending';
  /** lg: the balance at the top of the Shop. */
  size?: 'md' | 'lg';
};

/** Crystals: the gold crystal icon and the amount in gold-ink, read as "15 cristais". */
export function CrystalChip({ amount, variant = 'balance', size = 'md' }: CrystalChipProps) {
  const theme = useTheme();
  const pending = variant === 'pending';
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={pending ? messages.ui.crystalsPendingLabel(amount) : messages.ui.crystals(amount)}
      style={{
        flexDirection: 'row',
        alignSelf: 'flex-start',
        alignItems: 'center',
        gap: theme.spacing['space-1'],
        paddingVertical: theme.spacing['space-2'],
        paddingHorizontal: size === 'lg' ? theme.spacing['space-4'] : theme.spacing['space-3'],
        borderRadius: theme.radius['radius-pill'],
        backgroundColor: theme.colors[pending ? 'gold-surface' : 'surface-card'],
        borderWidth: theme.borderWidth[pending ? 'border-thick' : 'border-thin'],
        borderStyle: pending ? 'dashed' : 'solid',
        borderColor: theme.colors[pending ? 'gold' : 'line'],
      }}
    >
      <Icon name="crystal" size={size === 'lg' ? 'icon-md' : 'icon-sm'} color="gold" />
      <Text variant={size === 'lg' ? 'body-lg' : 'label'} bold color="gold-ink">
        {pending ? messages.ui.crystalsPending(amount) : String(amount)}
      </Text>
    </View>
  );
}
