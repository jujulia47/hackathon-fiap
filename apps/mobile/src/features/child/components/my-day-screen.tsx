import {
  dayPeriod,
  greetingFor,
  groupByPeriod,
  pickNowOccurrence,
  type ChildMode,
  type DayPeriod,
  type OccurrenceListItem,
} from '@hackathon/core';
import { useState, type ComponentType } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { DayOccurrence, NowCard } from '@/features/child/components/day-occurrence';
import { MyDayBanner } from '@/features/child/components/my-day-banner';
import { useChildDayRealtime } from '@/features/child/hooks/use-child-day-realtime';
import { useMinuteClock } from '@/features/child/hooks/use-minute-clock';
import { formatHour, hourAndMinute, localDateIn } from '@/features/child/lib/family-time';
import { useGetChildDayQuery, useGetStartStateQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.myDay;

/**
 * The button that forgets the pairing, in development only: __DEV__ is false in a production bundle,
 * so the branch, the require and the dev texts never reach the APK.
 */
function DevSignOut() {
  if (__DEV__) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only in development, see above.
    const { DevSignOutButton } = require('@/dev/dev-sign-out') as { DevSignOutButton: ComponentType };
    return <DevSignOutButton />;
  }
  return null;
}

type DayLineProps = { occurrences: OccurrenceListItem[]; timeZone: string; inkColor: InkColor };

/** The day's line: morning, afternoon, end of day and night, each with its header. Empty periods are left out. */
function DayLine({ occurrences, timeZone, inkColor }: DayLineProps) {
  const theme = useTheme();
  return (
    <View testID="day-line" style={{ gap: theme.spacing['space-6'] }}>
      {groupByPeriod(occurrences, timeZone)
        .filter((group) => group.occurrences.length > 0)
        .map((group) => (
          <View key={group.period} style={{ gap: theme.spacing['space-3'] }}>
            <Text variant="title-md" color={inkColor}>
              {text.periods[group.period]}
            </Text>
            {group.occurrences.map((occurrence) => (
              <DayOccurrence key={occurrence.id} occurrence={occurrence} timeZone={timeZone} />
            ))}
          </View>
        ))}
    </View>
  );
}

type InkColor = 'ink' | `period-${DayPeriod}-ink`;

type MyDayProps = {
  childId: string;
  name: string;
  timeZone: string;
  mode: ChildMode;
};

/**
 * "Meu dia" (mapa-de-telas): the greeting with the time, the period's illustration, the "Agora" card
 * and the day's line. Updates by itself (Realtime), on pull-to-refresh and when the day turns.
 */
export function MyDay({ childId, name, timeZone, mode }: MyDayProps) {
  const theme = useTheme();
  const now = useMinuteClock();
  const day = localDateIn(now, timeZone);
  const query = useGetChildDayQuery({ childId, day });
  useChildDayRealtime(childId);
  const [pulling, setPulling] = useState(false);
  const [showRest, setShowRest] = useState(false);

  const period = dayPeriod(now, timeZone);
  // The tone of the period, unless the theme is high contrast (periodTint null there).
  const tint = theme.periodTint === null ? null : period;
  const background = tint ? theme.colors[`period-${tint}`] : theme.colors['surface-page'];
  const inkColor: InkColor = tint ? `period-${tint}-ink` : 'ink';

  // Canceled ones leave the child's day: nothing to do and nothing to see (decisoes-de-produto).
  const occurrences = (query.data ?? []).filter((occurrence) => occurrence.status !== 'canceled');
  const nowOccurrence = pickNowOccurrence(occurrences, now);

  const refresh = async () => {
    setPulling(true);
    try {
      await query.refetch();
    } finally {
      setPulling(false);
    }
  };

  const content = () => {
    if (query.isLoading) return <LoadingState label={text.loading} lines={4} />;
    if (query.isError && !query.data) return <ErrorState title={text.loadError} onRetry={() => void query.refetch()} />;

    const empty = occurrences.length === 0 ? text.nothingToday[mode] : text.allDone[mode];
    const hasRest = occurrences.length > (nowOccurrence ? 1 : 0);
    const restVisible = !theme.simpleMode || showRest;
    return (
      <>
        {nowOccurrence ? (
          <NowCard occurrence={nowOccurrence} timeZone={timeZone} now={now} mode={mode} />
        ) : (
          <EmptyState icon={occurrences.length === 0 ? 'sun' : 'star'} title={empty.title} description={empty.description} />
        )}
        {theme.simpleMode && hasRest ? (
          <Button variant="secondary" block onPress={() => setShowRest((shown) => !shown)} accessibilityState={{ expanded: showRest }}>
            {showRest ? text.hideRestOfDay : text.seeRestOfDay}
          </Button>
        ) : null}
        {restVisible && hasRest ? <DayLine occurrences={occurrences} timeZone={timeZone} inkColor={inkColor} /> : null}
      </>
    );
  };

  const { hour } = hourAndMinute(now, timeZone);
  return (
    <SafeAreaView testID="my-day" style={[styles.screen, { backgroundColor: background }]}>
      <ScrollView
        testID="my-day-scroll"
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} />}
        contentContainerStyle={{
          gap: theme.spacing[theme.simpleMode ? 'space-8' : 'space-6'],
          padding: theme.spacing['space-6'],
        }}
      >
        <View style={{ gap: theme.spacing['space-1'] }}>
          <Text variant="title-xl" color={inkColor}>
            {text.greetings[greetingFor(period)](name)}
          </Text>
          <Text testID="my-day-clock" variant="body-lg" color={inkColor}>
            {text.clock(hour, formatHour(now, timeZone))}
          </Text>
        </View>
        {/* Decoration: out in low stimulus and in the simple mode (preferencias.md); the tone stays. */}
        {theme.lowStimulus || theme.simpleMode ? null : <MyDayBanner period={period} mode={mode} />}
        {content()}
        <DevSignOut />
      </ScrollView>
    </SafeAreaView>
  );
}

/** /home: "Meu dia" of the signed-in child. The (child) layout already checked the session. */
export function MyDayScreen() {
  const start = useGetStartStateQuery();
  if (start.data?.status !== 'child') return null;
  const { profile, family, mode } = start.data.context;
  // "Bom dia, Luísa!": the first name, as people call a child.
  const firstName = profile.displayName.split(' ')[0] ?? profile.displayName;
  return <MyDay childId={profile.id} name={firstName} timeZone={family.timezone} mode={mode ?? 'child'} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
