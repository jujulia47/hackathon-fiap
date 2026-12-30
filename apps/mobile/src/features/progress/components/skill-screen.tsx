import type { ChildMode, LocalDate } from '@hackathon/core';
import { router, useLocalSearchParams } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Divider } from '@/components/ui/divider';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Footprint } from '@/components/ui/footprint-trail';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { SkillIcon, SkillSummary } from '@/features/progress/components/skill-card';
import { useSkillProgressRealtime } from '@/features/progress/hooks/use-skill-progress-realtime';
import { footprintLabel, footprintLine, skillProgressText } from '@/features/progress/lib/skill-progress-text';
import { useMinuteClock } from '@/hooks/use-minute-clock';
import { useGetStartStateQuery, useListSkillProgressQuery } from '@/lib/store';
import { localDateIn } from '@/lib/time/family-time';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.progress;

type SkillDetailProps = { childId: string; skillId: string; mode: ChildMode; timeZone: string };

/**
 * A skill's detail (B5-2): the level and how far to the next, then every footprint the list read,
 * newest first, each with its task, day and mark ("Preparar a mochila · ontem · sozinho"), each read
 * by TalkBack with the mark and the task. The same query as the list: live with it.
 */
export function SkillDetail({ childId, skillId, mode, timeZone }: SkillDetailProps) {
  const theme = useTheme();
  const now = useMinuteClock();
  const progress = useListSkillProgressQuery(childId);
  useSkillProgressRealtime(childId);
  const [pulling, setPulling] = useState(false);
  const today = localDateIn(now, timeZone) as LocalDate;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/progress'));
  const entry = progress.data?.find((skill) => skill.skillId === skillId);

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
    if (!entry) return <EmptyState icon="footprint" title={text.notFound} />;
    const words = skillProgressText(entry, mode);
    return (
      <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-3'] }}>
          <SkillIcon icon={entry.icon} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="title-xl">{entry.name}</Text>
          </View>
        </View>
        <View accessible accessibilityLabel={[words.stepsLabel, words.goal, words.next, words.week].filter(Boolean).join('. ')}>
          <SkillSummary words={words} testID="skill-detail" />
        </View>
        <View style={{ gap: theme.spacing['space-2'] }}>
          <Text variant="title-lg">{text.footprintsTitle[mode]}</Text>
          {entry.footprints.length > 0 ? (
            <Text variant="caption" color="ink-muted">
              {text.footprintsHint}
            </Text>
          ) : null}
        </View>
        {entry.footprints.length === 0 ? (
          <Text variant="body" color="ink-muted">
            {text.noFootprints[mode]}
          </Text>
        ) : (
          <View
            testID="footprint-list"
            style={{
              overflow: 'hidden',
              borderRadius: theme.radius['radius-lg'],
              backgroundColor: theme.colors['surface-card'],
              borderWidth: theme.borderWidth['border-thin'],
              borderColor: theme.colors.line,
            }}
          >
            {entry.footprints.map((footprint, index) => (
              <View key={footprint.id}>
                {index > 0 ? <Divider /> : null}
                <View
                  testID={`footprint-row-${footprint.id}`}
                  accessible
                  accessibilityLabel={footprintLabel(footprint, today)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-3'], padding: theme.spacing['space-4'] }}
                >
                  <View style={{ width: theme.size['icon-lg'], alignItems: 'center' }}>
                    <Footprint result={footprint.result} half={footprint.weight < 1} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text variant="body">{footprintLine(footprint, today)}</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </>
    );
  };

  return (
    <SafeAreaView testID="skill-screen" style={[styles.screen, { backgroundColor: theme.colors[theme.ambient.page] }]}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} />}
        contentContainerStyle={{ gap: theme.spacing['space-6'], padding: theme.spacing['space-6'] }}
      >
        <Button variant="ghost" icon="back" onPress={back}>
          {text.backToList[mode]}
        </Button>
        {content()}
      </ScrollView>
    </SafeAreaView>
  );
}

/** /progress/[skillId]. */
export function SkillScreen() {
  const start = useGetStartStateQuery();
  const { skillId } = useLocalSearchParams<{ skillId: string }>();
  if (start.data?.status !== 'child' || !skillId) return null;
  const { profile, mode, family } = start.data.context;
  return <SkillDetail childId={profile.id} skillId={skillId} mode={mode ?? 'child'} timeZone={family.timezone} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
