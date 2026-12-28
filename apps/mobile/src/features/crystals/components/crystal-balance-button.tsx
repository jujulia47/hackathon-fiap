import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { CrystalChip } from '@/components/ui/crystal-chip';
import { useCrystalsRealtime } from '@/features/crystals/hooks/use-crystals-realtime';
import { useGetCrystalSummaryQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

/**
 * The balance in the bar of "Meu dia" (B4-7): the CrystalChip, live; a tap opens "Meus cristais".
 * Nothing while the balance is read (the chip never shows a 0 that is not true).
 */
export function CrystalBalanceButton({ childId }: { childId: string }) {
  const theme = useTheme();
  const summary = useGetCrystalSummaryQuery(childId);
  useCrystalsRealtime(childId);
  if (!summary.data) return null;
  const { balance } = summary.data;
  return (
    <Pressable
      testID="crystal-balance-button"
      accessibilityRole="button"
      accessibilityLabel={messages.crystals.open(balance)}
      onPress={() => router.push('/crystals')}
      style={({ pressed }) => ({
        minHeight: theme.size['tap-target'],
        minWidth: theme.size['tap-target'],
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: theme.radius['radius-pill'],
        // Pressed: the background changes, as a loose link (the chip itself stays the same).
        backgroundColor: pressed ? theme.colors['surface-sunken'] : 'transparent',
      })}
    >
      <CrystalChip amount={balance} />
    </Pressable>
  );
}
