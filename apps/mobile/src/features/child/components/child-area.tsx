import { Redirect, Stack } from 'expo-router';

import { LoadingState } from '@/components/ui/loading-state';
import { EntryScreen } from '@/features/entry/components/screen';
import { useTouchDevice } from '@/features/child/hooks/use-touch-device';
import { useGetStartStateQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

/**
 * The (child) group: only with the child's session. When the check says otherwise (the phone was
 * disconnected while open), back to the start, which leads to the right screen.
 */
export function ChildArea() {
  const theme = useTheme();
  const start = useGetStartStateQuery();
  useTouchDevice();

  if (start.data && start.data.status !== 'child' && !start.isFetching) return <Redirect href="/" />;
  if (!start.data || start.data.status !== 'child') {
    return (
      <EntryScreen>
        <LoadingState variant="indicator" label={messages.start.checking} />
      </EntryScreen>
    );
  }
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors['surface-page'] },
        animation: theme.reducedMotion ? 'none' : 'default',
      }}
    />
  );
}
