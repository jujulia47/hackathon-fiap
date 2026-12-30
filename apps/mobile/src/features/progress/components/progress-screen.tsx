import type { ChildMode } from '@hackathon/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { SkillCard } from '@/features/progress/components/skill-card';
import { useSkillProgressRealtime } from '@/features/progress/hooks/use-skill-progress-realtime';
import { useGetStartStateQuery, useListSkillProgressQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.progress;

type ProgressProps = { childId: string; mode: ChildMode };

/**
 * "Meu progresso" (B5-2), the first screen of the future Mapa tab (B5-3): each active skill with its
 * icon, the level in words and in 3 steps, the trail of its latest footprints and how far to the
 * next level. A tap opens the skill's footprints. Live (Realtime), and on pull.
 */
export function Progress({ childId, mode }: ProgressProps) {
  const theme = useTheme();
  const progress = useListSkillProgressQuery(childId);
  useSkillProgressRealtime(childId);
  const [pulling, setPulling] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  const refresh = async () => {
    setPulling(true);
    try {
      await progress.refetch();
    } finally {
      setPulling(false);
    }
  };

  const content = () => {
    if (progress.isLoading) return <LoadingState label={text.loading} lines={3} />;
    if (!progress.data) return <ErrorState title={text.loadError} onRetry={() => void progress.refetch()} />;
    if (progress.data.length === 0) return <EmptyState icon="footprint" title={text.empty.title} description={text.empty.description} />;
    return (
      <View testID="skill-list" style={{ gap: theme.spacing['space-4'] }}>
        {progress.data.map((entry) => (
          <SkillCard key={entry.skillId} entry={entry} mode={mode} />
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView testID="progress-screen" style={[styles.screen, { backgroundColor: theme.colors[theme.ambient.page] }]}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} />}
        contentContainerStyle={{ gap: theme.spacing['space-6'], padding: theme.spacing['space-6'] }}
      >
        <Button variant="ghost" icon="back" onPress={back}>
          {text.back}
        </Button>
        <View style={{ gap: theme.spacing['space-2'] }}>
          <Text variant="title-xl">{text.title[mode]}</Text>
          <Text variant="body" color="ink-muted">
            {text.intro[mode]}
          </Text>
        </View>
        {content()}
      </ScrollView>
    </SafeAreaView>
  );
}

/** /progress: the signed-in child's (or the child's in "Usar como"). The (child) layout already checked the session. */
export function ProgressScreen() {
  const start = useGetStartStateQuery();
  if (start.data?.status !== 'child') return null;
  return <Progress childId={start.data.context.profile.id} mode={start.data.context.mode ?? 'child'} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
