import type { MyContext } from '@hackathon/core';
import { useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView } from 'react-native';

import { Text } from '@/components/ui/text';
import { useGetStartStateQuery } from '@/lib/store';
import { useTheme } from '@/theme/theme-provider';

/** The guardian's context: the (guardian) layout already checked it. */
export function useGuardianContext(): MyContext | null {
  const start = useGetStartStateQuery();
  return start.data?.status === 'guardian' ? start.data.context : null;
}

export type GuardianScreenProps = {
  title: string;
  /** Pull to refresh: reads the screen's queries again. */
  onRefresh: () => Promise<unknown>;
  children: ReactNode;
  testID?: string;
};

/** The frame of a tab of the guardian's area: its title, the content and pull to refresh. */
export function GuardianScreen({ title, onRefresh, children, testID }: GuardianScreenProps) {
  const theme = useTheme();
  const [pulling, setPulling] = useState(false);
  const refresh = async () => {
    setPulling(true);
    try {
      await onRefresh();
    } finally {
      setPulling(false);
    }
  };
  return (
    <ScrollView
      testID={testID}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} />}
      contentContainerStyle={{ gap: theme.spacing['space-6'], padding: theme.spacing['space-6'] }}
    >
      <Text variant="title-xl" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </ScrollView>
  );
}
