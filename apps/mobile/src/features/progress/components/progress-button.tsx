import type { ChildMode } from '@hackathon/core';
import { router } from 'expo-router';

import { IconButton } from '@/components/ui/icon-button';
import { messages } from '@/messages/pt-BR';

/** "Meu progresso" in the bar of "Meu dia" (B5-2), beside the CrystalChip, until the Mapa tab (B5-3). */
export function ProgressButton({ mode }: { mode: ChildMode }) {
  return (
    <IconButton
      testID="progress-button"
      icon="footprint"
      variant="ghost"
      accessibilityLabel={messages.progress.open[mode]}
      accessibilityHint={messages.progress.openHint}
      onPress={() => router.push('/progress')}
    />
  );
}
