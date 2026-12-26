import {
  dayPeriod,
  dayProgress,
  greetingFor,
  groupByPeriod,
  pickNowOccurrence,
  type ChildMode,
  type OccurrenceListItem,
} from '@hackathon/core';
import { useState, type ComponentType, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Divider } from '@/components/ui/divider';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Text } from '@/components/ui/text';
import { DayOccurrence, NowCard } from '@/features/child/components/day-occurrence';
import { MyDayBanner } from '@/features/child/components/my-day-banner';
import { useChildDayRealtime } from '@/features/child/hooks/use-child-day-realtime';
import { useMinuteClock } from '@/hooks/use-minute-clock';
import { formatHour, hourAndMinute, localDateIn } from '@/lib/time/family-time';
import { useGetChildDayQuery, useGetStartStateQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.myDay;

/**
 * The development tools (catalog link, forget the pairing), in development only: __DEV__ is false in
 * a production bundle, so the branch, the require and the dev texts never reach the APK.
 */
function DevTools() {
  if (__DEV__) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only in development, see above.
    const { DevTools: Tools } = require('@/dev/dev-tools') as { DevTools: ComponentType };
    return <Tools />;
  }
  return null;
}

/** A card of the child's screens: surface-card with the period's line (colored layer). */
function AmbientCard({ children, testID }: { children: ReactNode; testID?: string }) {
  const theme = useTheme();
  return (
    <View
      testID={testID}
      style={{
        overflow: 'hidden',
        borderRadius: theme.radius['radius-lg'],
        backgroundColor: theme.colors['surface-card'],
        borderWidth: theme.borderWidth['border-thin'],
        borderColor: theme.colors[theme.ambient.line],
      }}
    >
      {children}
    </View>
  );
}

/** "Um passo de cada vez": the ring (done and awaiting confirmation count) and "2 de 6 feitas hoje". */
function DayProgressCard({ occurrences, mode }: { occurrences: OccurrenceListItem[]; mode: ChildMode }) {
  const theme = useTheme();
  const { done, total } = dayProgress(occurrences);
  const copy = text.progress[mode];
  const count = copy.count(done, total);
  return (
    <AmbientCard testID="day-progress">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-4'], padding: theme.spacing['space-4'] }}>
        <ProgressRing done={done} total={total} valueText={count} />
        <View style={{ flex: 1, minWidth: 0, gap: theme.spacing['space-1'] }}>
          <Text variant="title-md">{copy.title}</Text>
          <Text variant="body" color="ink-muted" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {count}
          </Text>
        </View>
      </View>
    </AmbientCard>
  );
}

type DayListProps = { occurrences: OccurrenceListItem[]; timeZone: string };

/**
 * The day's list by period (morning, afternoon, end of day, night), each with the period's icon in
 * its header and its items in one card, separated by dividers (never a box inside a box). Empty
 * periods are left out.
 */
function DayList({ occurrences, timeZone }: DayListProps) {
  const theme = useTheme();
  return (
    <View testID="day-line" style={{ gap: theme.spacing['space-6'] }}>
      {groupByPeriod(occurrences, timeZone)
        .filter((group) => group.occurrences.length > 0)
        .map((group) => (
          <View key={group.period} testID={`day-group-${group.period}`} style={{ gap: theme.spacing['space-2'] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-2'] }}>
              <Icon name={group.period} size="icon-md" color="ink-muted" />
              <Text variant="title-md">{text.periods[group.period]}</Text>
            </View>
            <AmbientCard>
              {group.occurrences.map((occurrence, index) => (
                <View key={occurrence.id}>
                  {index > 0 ? <Divider /> : null}
                  <DayOccurrence occurrence={occurrence} timeZone={timeZone} />
                </View>
              ))}
            </AmbientCard>
          </View>
        ))}
    </View>
  );
}

type MyDayProps = {
  childId: string;
  name: string;
  timeZone: string;
  mode: ChildMode;
};

/**
 * "Meu dia" (mapa-de-telas, colored layer): the greeting with the time, the period's banner, the
 * day's progress, the "Agora" card and the rest of the day by period, on the period's page. Updates
 * by itself (Realtime), on pull-to-refresh and when the day turns.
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

  // Canceled ones leave the child's day: nothing to do and nothing to see (decisoes-de-produto).
  const occurrences = (query.data ?? []).filter((occurrence) => occurrence.status !== 'canceled');
  const nowOccurrence = pickNowOccurrence(occurrences, now);
  // The "Agora" one is not repeated in the list.
  const rest = occurrences.filter((occurrence) => occurrence.id !== nowOccurrence?.id);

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
    const hasRest = rest.length > 0;
    const restVisible = !theme.simpleMode || showRest;
    return (
      <>
        {occurrences.length > 0 ? <DayProgressCard occurrences={occurrences} mode={mode} /> : null}
        {nowOccurrence ? (
          <NowCard occurrence={nowOccurrence} timeZone={timeZone} now={now} mode={mode} />
        ) : (
          <EmptyState icon={occurrences.length === 0 ? 'sun' : 'star'} title={empty.title} description={empty.description} />
        )}
        {hasRest ? (
          <View style={{ gap: theme.spacing['space-4'] }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: theme.spacing['space-2'] }}>
              <Text variant="title-lg">{text.dayTitle[mode]}</Text>
              <Text variant="body" color="ink-muted">
                {text.activities(occurrences.length)}
              </Text>
            </View>
            {theme.simpleMode ? (
              <Button variant="secondary" block onPress={() => setShowRest((shown) => !shown)} accessibilityState={{ expanded: showRest }}>
                {showRest ? text.hideRestOfDay : text.seeRestOfDay}
              </Button>
            ) : null}
            {restVisible ? <DayList occurrences={rest} timeZone={timeZone} /> : null}
          </View>
        ) : null}
      </>
    );
  };

  const { hour } = hourAndMinute(now, timeZone);
  return (
    <SafeAreaView testID="my-day" style={[styles.screen, { backgroundColor: theme.colors[theme.ambient.page] }]}>
      <ScrollView
        testID="my-day-scroll"
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} />}
        contentContainerStyle={{
          gap: theme.spacing[theme.simpleMode ? 'space-8' : 'space-6'],
          padding: theme.spacing['space-6'],
        }}
      >
        <View style={{ gap: theme.spacing['space-1'] }}>
          <Text variant="title-xl">{text.greetings[greetingFor(period)](name)}</Text>
          <Text testID="my-day-clock" variant="body-lg" color="ink-muted">
            {text.clock(hour, formatHour(now, timeZone))}
          </Text>
        </View>
        {/* Decoration: out in low stimulus and in the simple mode (preferencias.md); the tone stays. */}
        {theme.lowStimulus || theme.simpleMode ? null : <MyDayBanner period={period} mode={mode} />}
        {content()}
        <DevTools />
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
