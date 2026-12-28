import { groupCrystalStatement, type CrystalLine } from '@hackathon/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { CrystalChip } from '@/components/ui/crystal-chip';
import { Divider } from '@/components/ui/divider';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { useCrystalsRealtime } from '@/features/crystals/hooks/use-crystals-realtime';
import { crystalLineText } from '@/features/crystals/lib/crystal-line-text';
import { useMinuteClock } from '@/hooks/use-minute-clock';
import { useGetCrystalStatementInfiniteQuery, useGetCrystalSummaryQuery, useGetStartStateQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.crystals;

/** One line: the icon, what happened, the detail and when, and the amount with its sign; read whole. */
function CrystalRow({ line, now, timeZone }: { line: CrystalLine; now: Date; timeZone: string }) {
  const theme = useTheme();
  const row = crystalLineText(line, now, timeZone);
  return (
    <View
      testID={`crystal-line-${line.id}`}
      accessible
      accessibilityLabel={row.label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-3'], padding: theme.spacing['space-4'] }}
    >
      <Icon name={row.icon} size="icon-md" color="ink-muted" />
      <View style={{ flex: 1, minWidth: 0, gap: theme.spacing['space-1'] }}>
        <Text variant="body" bold>
          {row.title}
        </Text>
        {row.detail ? (
          <Text variant="caption" color="ink-muted">
            {row.detail}
          </Text>
        ) : null}
        <Text variant="caption" color="ink-muted">
          {row.when}
        </Text>
      </View>
      {/* The sign says it: no color of failure for a negative amount (Design System). */}
      <Text variant="body-lg" bold color="gold-ink">
        {row.amount}
      </Text>
    </View>
  );
}

type CrystalsProps = { childId: string; timeZone: string };

/**
 * "Meus cristais" (B4-7): the balance, big, with the crystals on the way beside it (visible, not
 * spendable), and what happened, newest first, a page at a time. Live (Realtime), and on pull.
 */
export function Crystals({ childId, timeZone }: CrystalsProps) {
  const theme = useTheme();
  const now = useMinuteClock();
  const summary = useGetCrystalSummaryQuery(childId);
  const statement = useGetCrystalStatementInfiniteQuery(childId);
  useCrystalsRealtime(childId);
  const [pulling, setPulling] = useState(false);

  const entries = statement.data?.pages.flatMap((page) => page.entries) ?? [];
  const lines = groupCrystalStatement(entries);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  const refresh = async () => {
    setPulling(true);
    try {
      await Promise.all([summary.refetch(), statement.refetch()]);
    } finally {
      setPulling(false);
    }
  };

  const history = () => {
    if (statement.isLoading) return <LoadingState label={text.loading} lines={3} />;
    if (statement.isError && !statement.data) return <ErrorState title={text.loadError} onRetry={() => void statement.refetch()} />;
    if (lines.length === 0) return <EmptyState icon="crystal" title={text.empty.title} description={text.empty.description} />;
    return (
      <View style={{ gap: theme.spacing['space-4'] }}>
        <View
          testID="crystal-statement"
          style={{
            overflow: 'hidden',
            borderRadius: theme.radius['radius-lg'],
            backgroundColor: theme.colors['surface-card'],
            borderWidth: theme.borderWidth['border-thin'],
            borderColor: theme.colors.line,
          }}
        >
          {lines.map((line, index) => (
            <View key={line.id}>
              {index > 0 ? <Divider /> : null}
              <CrystalRow line={line} now={now} timeZone={timeZone} />
            </View>
          ))}
        </View>
        {statement.hasNextPage ? (
          <Button
            variant="secondary"
            block
            onPress={() => void statement.fetchNextPage()}
            loading={statement.isFetchingNextPage}
            loadingText={text.loadingMore}
          >
            {text.more}
          </Button>
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView testID="crystals-screen" style={[styles.screen, { backgroundColor: theme.colors[theme.ambient.page] }]}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} />}
        contentContainerStyle={{ gap: theme.spacing['space-6'], padding: theme.spacing['space-6'] }}
      >
        <Button variant="ghost" icon="back" onPress={back}>
          {text.back}
        </Button>
        <Text variant="title-xl">{text.title}</Text>
        <View
          testID="crystal-balance"
          style={{
            gap: theme.spacing['space-3'],
            padding: theme.spacing['space-6'],
            borderRadius: theme.radius['radius-lg'],
            backgroundColor: theme.colors['surface-card'],
            borderWidth: theme.borderWidth['border-thin'],
            borderColor: theme.colors[theme.ambient.line],
          }}
        >
          <Text variant="label" color="ink-muted">
            {text.balance}
          </Text>
          {summary.data ? (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing['space-3'] }}>
                <View
                  accessible
                  accessibilityLabel={messages.ui.crystals(summary.data.balance)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-2'] }}
                >
                  <Icon name="crystal" size="icon-lg" color="gold" />
                  <Text variant="title-xl" color="gold-ink">
                    {String(summary.data.balance)}
                  </Text>
                </View>
                {summary.data.onTheWay > 0 ? <CrystalChip amount={summary.data.onTheWay} variant="pending" /> : null}
              </View>
              {summary.data.onTheWay > 0 ? (
                <Text variant="caption" color="ink-muted">
                  {text.onTheWayHint}
                </Text>
              ) : null}
            </>
          ) : summary.isError ? (
            <ErrorState title={text.loadError} onRetry={() => void summary.refetch()} />
          ) : (
            <LoadingState label={text.loading} lines={1} />
          )}
        </View>
        <Text variant="title-lg">{text.history}</Text>
        {history()}
      </ScrollView>
    </SafeAreaView>
  );
}

/** /crystals: the signed-in child's. The (child) layout already checked the session. */
export function CrystalsScreen() {
  const start = useGetStartStateQuery();
  if (start.data?.status !== 'child') return null;
  return <Crystals childId={start.data.context.profile.id} timeZone={start.data.context.family.timezone} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
