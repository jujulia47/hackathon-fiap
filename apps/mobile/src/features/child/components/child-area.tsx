import { Redirect, Stack, usePathname } from 'expo-router';
import { View } from 'react-native';

import { LoadingState } from '@/components/ui/loading-state';
import { useChildModeBack } from '@/features/child-mode/hooks/use-child-mode-back';
import { EntryScreen } from '@/features/entry/components/screen';
import { ChildTabs, isChildTabPath } from '@/features/child/components/child-tabs';
import { ParentsAreaProvider } from '@/features/parents-area/components/parents-area-provider';
import { useTouchDevice } from '@/features/child/hooks/use-touch-device';
import { ReminderSync } from '@/features/reminders/components/reminder-sync';
import { useGetStartStateQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

/**
 * The (child) group: only with the child's session, or a guardian's phone in "Usar como [filho]"
 * (ADR-019). When the check says otherwise (the phone was disconnected while open), back to the
 * start, which leads to the right screen. In the child's mode the phone is not the child's: no
 * last_seen_at for her device, no local reminders (they belong to her own phone), and the back button
 * does not leave the mode. On the child's own phone, the parents' area (B5-0) opens inside this
 * group, so the child's area, her reminders and her session stay as they are underneath it.
 */
export function ChildArea() {
  const theme = useTheme();
  const start = useGetStartStateQuery();
  const pathname = usePathname();
  const acting = start.data?.status === 'child' && start.data.actingGuardian !== undefined;
  useTouchDevice(start.data?.status === 'child' && !acting);
  useChildModeBack(acting);

  if (start.data && start.data.status !== 'child' && !start.isFetching) return <Redirect href="/" />;
  if (!start.data || start.data.status !== 'child') {
    return (
      <EntryScreen>
        <LoadingState variant="indicator" label={messages.start.checking} />
      </EntryScreen>
    );
  }
  const { profile, family } = start.data.context;
  // The reminders show the first name only (never the full name).
  const firstName = profile.displayName.split(' ')[0] ?? profile.displayName;
  return (
    <ParentsAreaProvider>
      {acting ? null : <ReminderSync childId={profile.id} firstName={firstName} timeZone={family.timezone} />}
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.colors['surface-page'] },
            animation: theme.reducedMotion ? 'none' : 'default',
          }}
        >
          {/* A tab, not a step forward: no slide (B5-3). */}
          <Stack.Screen name="map" options={{ animation: 'none' }} />
        </Stack>
      </View>
      {isChildTabPath(pathname) ? <ChildTabs /> : null}
    </ParentsAreaProvider>
  );
}
