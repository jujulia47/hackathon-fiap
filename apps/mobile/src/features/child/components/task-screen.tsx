import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { Text } from '@/components/ui/text';
import { useMinuteClock } from '@/features/child/hooks/use-minute-clock';
import { localDateIn } from '@/features/child/lib/family-time';
import { useGetChildDayQuery, useGetStartStateQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.task;

/**
 * /task/[id], for now: the title and status of the occurrence (from the day already loaded) and the
 * way back.
 * The task screen itself, with its steps and actions, comes in B3-7.
 */
export function TaskScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const now = useMinuteClock();
  const start = useGetStartStateQuery();
  const context = start.data?.status === 'child' ? start.data.context : null;
  const day = useGetChildDayQuery(
    context ? { childId: context.profile.id, day: localDateIn(now, context.family.timezone) } : { childId: '', day: '' },
    { skip: !context },
  );
  const occurrence = day.data?.find((item) => item.id === id);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors['surface-page'] }]}>
      <ScrollView contentContainerStyle={{ gap: theme.spacing['space-6'], padding: theme.spacing['space-6'] }}>
        <Button variant="ghost" icon="back" onPress={back}>
          {text.back}
        </Button>
        {occurrence ? (
          <>
            <Text variant="title-xl">{occurrence.task.title}</Text>
            <StatusBadge status={occurrence.status} />
          </>
        ) : day.isLoading ? null : (
          <EmptyState icon="search" title={text.notFound} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
