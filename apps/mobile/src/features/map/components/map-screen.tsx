import type { ChildMode } from '@hackathon/core';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { mapRegions, SkillMap } from '@/features/map/components/skill-map';
import { useRevealOnce } from '@/features/map/hooks/use-reveal-once';
import { useSkillProgressRealtime } from '@/features/progress/hooks/use-skill-progress-realtime';
import { markEnd, MAP_TAB_MARK } from '@/lib/perf/marks';
import { useGetStartStateQuery, useListSkillProgressQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.map;

type MapProps = { childId: string; mode: ChildMode };

/**
 * The Mapa tab (B5-3): the map of the period, each skill a region with its fog (the atlas: its level
 * marker), a tap on a region opens its footprints, and "Ver em lista" opens "Meu progresso". Live
 * with the same channel as the list. The fog clears with an animation once, when a region is first
 * seen revealed, and not at all with reduced motion.
 */
export function SkillMapView({ childId, mode }: MapProps) {
  const theme = useTheme();
  const progress = useListSkillProgressQuery(childId);
  useSkillProgressRealtime(childId);
  const [pulling, setPulling] = useState(false);
  const { regions, left } = mapRegions(progress.data ?? []);
  const reveal = useRevealOnce(
    childId,
    regions.filter((region) => region.fog === 'none').map((region) => region.skill.skillId),
  );
  const shown = useCallback(() => markEnd(MAP_TAB_MARK), []);

  const refresh = async () => {
    setPulling(true);
    try {
      await progress.refetch();
    } finally {
      setPulling(false);
    }
  };

  const content = () => {
    if (progress.isLoading || !reveal.ready) return <LoadingState label={text.loading} lines={3} />;
    if (!progress.data) return <ErrorState title={text.loadError} onRetry={() => void progress.refetch()} />;
    if (progress.data.length === 0) return <EmptyState icon="map" title={text.empty.title} description={text.empty.description} />;
    return (
      <>
        <SkillMap
          mode={mode}
          period={theme.period}
          regions={regions}
          revealing={reveal.pending}
          onRevealed={reveal.done}
          onShown={shown}
        />
        {left.length > 0 ? (
          <Text variant="caption" color="ink-muted">
            {text.moreInList(left.length)}
          </Text>
        ) : null}
      </>
    );
  };

  return (
    <SafeAreaView testID="map-screen" edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: theme.colors[theme.ambient.page] }]}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} />}
        contentContainerStyle={{ gap: theme.spacing['space-4'], padding: theme.spacing['space-6'] }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-3'] }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="title-xl">{text.title[mode]}</Text>
          </View>
          <Button variant="secondary" icon="list" onPress={() => router.push('/progress')}>
            {text.seeList}
          </Button>
        </View>
        <Text variant="body" color="ink-muted">
          {text.intro[mode]}
        </Text>
        {content()}
      </ScrollView>
    </SafeAreaView>
  );
}

/** /map: the signed-in child's (or the child's in "Usar como"). The (child) layout already checked the session. */
export function MapScreen() {
  const start = useGetStartStateQuery();
  if (start.data?.status !== 'child') return null;
  return <SkillMapView childId={start.data.context.profile.id} mode={start.data.context.mode ?? 'child'} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
