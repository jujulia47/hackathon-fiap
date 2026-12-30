import {
  arrangeChildDay,
  countableOccurrences,
  dayPeriod,
  dayProgress,
  greetingFor,
  groupByPeriod,
  pickNowOccurrence,
  planReminders,
  type ChildDayEntry,
  type ChildMode,
  type ChoiceDay,
  type OccurrenceListItem,
} from '@hackathon/core';
import { useRouter } from 'expo-router';
import { useState, type ComponentType, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Divider } from '@/components/ui/divider';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { IconButton } from '@/components/ui/icon-button';
import { LoadingState } from '@/components/ui/loading-state';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Text } from '@/components/ui/text';
import { ChoiceCard, ChosenNote, OrderCard } from '@/features/child/components/choice-cards';
import { DayOccurrence, NowCard } from '@/features/child/components/day-occurrence';
import { MyDayBanner } from '@/features/child/components/my-day-banner';
import { useChildDayRealtime } from '@/features/child/hooks/use-child-day-realtime';
import { CrystalBalanceButton } from '@/features/crystals/components/crystal-balance-button';
import { ProgressButton } from '@/features/progress/components/progress-button';
import { RemindersIntro } from '@/features/reminders/components/reminders-intro';
import { useMinuteClock } from '@/hooks/use-minute-clock';
import { formatHour, hourAndMinute, localDateIn } from '@/lib/time/family-time';
import { useGetChildChoiceDaysQuery, useGetChildDayQuery, useGetStartStateQuery } from '@/lib/store';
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

type Entry = ChildDayEntry<OccurrenceListItem>;

/** What the entries of the day need to show a choice: the options to change to, who is changing. */
type ChoiceContext = {
  mode: ChildMode;
  /** The choice day being changed ("Trocar" pressed), if any. */
  changing: string | null;
  setChanging: (id: string | null) => void;
  /** Every option of a group day that can still be chosen (todo, or left aside as not_chosen). */
  optionsOf: (choiceDay: ChoiceDay) => OccurrenceListItem[];
};

/**
 * One entry of the day's list: a task, "Você escolhe" (a group nothing was chosen in yet), or a
 * chosen option, with the group's name and "Trocar" until it starts.
 */
function DayEntry({ entry, timeZone, choice }: { entry: Entry; timeZone: string; choice: ChoiceContext }) {
  if (entry.kind === 'choice') {
    return <ChoiceCard choiceDay={entry.choiceDay} options={entry.options} mode={choice.mode} />;
  }
  const group = entry.group;
  if (group?.kind === 'one_of_three') {
    if (choice.changing === group.choiceDay.id && group.canChange) {
      return (
        <ChoiceCard
          choiceDay={group.choiceDay}
          options={choice.optionsOf(group.choiceDay)}
          mode={choice.mode}
          chosenId={entry.id}
          onKeep={() => choice.setChanging(null)}
          onChosen={() => choice.setChanging(null)}
        />
      );
    }
    return (
      <View>
        <DayOccurrence occurrence={entry.occurrence} timeZone={timeZone} />
        <ChosenNote group={group.title} canChange={group.canChange} onChange={() => choice.setChanging(group.choiceDay.id)} />
      </View>
    );
  }
  return <DayOccurrence occurrence={entry.occurrence} timeZone={timeZone} />;
}

type DayListProps = { entries: Entry[]; timeZone: string; choice: ChoiceContext };

/**
 * The day's list by period (morning, afternoon, end of day, night), each with the period's icon in
 * its header and its items in one card, separated by dividers (never a box inside a box). Empty
 * periods are left out. A choice group shows as one entry until the child chooses.
 */
function DayList({ entries, timeZone, choice }: DayListProps) {
  const theme = useTheme();
  return (
    <View testID="day-line" style={{ gap: theme.spacing['space-6'] }}>
      {groupByPeriod(entries, timeZone)
        .filter((group) => group.occurrences.length > 0)
        .map((group) => (
          <View key={group.period} testID={`day-group-${group.period}`} style={{ gap: theme.spacing['space-2'] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-2'] }}>
              <Icon name={group.period} size="icon-md" color="ink-muted" />
              <Text variant="title-md">{text.periods[group.period]}</Text>
            </View>
            {group.occurrences
              .filter((entry) => isOwnCard(entry, choice.changing))
              .map((entry) => (
                <DayEntry key={entry.id} entry={entry} timeZone={timeZone} choice={choice} />
              ))}
            {group.occurrences.some((entry) => !isOwnCard(entry, choice.changing)) ? (
              <AmbientCard>
                {group.occurrences
                  .filter((entry) => !isOwnCard(entry, choice.changing))
                  .map((entry, index) => (
                    <View key={entry.id}>
                      {index > 0 ? <Divider /> : null}
                      <DayEntry entry={entry} timeZone={timeZone} choice={choice} />
                    </View>
                  ))}
              </AmbientCard>
            ) : null}
          </View>
        ))}
    </View>
  );
}

/** "Você escolhe" (and a choice being changed) is a card of its own, outside the period's card. */
function isOwnCard(entry: Entry, changing: string | null): boolean {
  if (entry.kind === 'choice') return true;
  return entry.group?.kind === 'one_of_three' && entry.group.canChange && entry.group.choiceDay.id === changing;
}

/** The order groups of the day that still have something to do, each with its items in order. */
function orderGroups(entries: Entry[]): { choiceDay: ChoiceDay; items: OccurrenceListItem[] }[] {
  const groups = new Map<string, { choiceDay: ChoiceDay; items: OccurrenceListItem[] }>();
  for (const entry of entries) {
    if (entry.kind !== 'occurrence' || entry.group?.kind !== 'order') continue;
    const group = groups.get(entry.group.choiceDay.id) ?? { choiceDay: entry.group.choiceDay, items: [] };
    group.items.push(entry.occurrence);
    groups.set(entry.group.choiceDay.id, group);
  }
  return [...groups.values()]
    .filter(({ choiceDay, items }) => !choiceDay.closedAt && items.some((item) => item.status === 'todo'))
    .map(({ choiceDay, items }) => ({
      choiceDay,
      // arrangeChildDay already sorted them by time, then by the group's order.
      items: [...items].sort((a, b) => indexIn(entries, a.id) - indexIn(entries, b.id)),
    }));
}

const indexIn = (entries: Entry[], id: string) => entries.findIndex((entry) => entry.id === id);

/**
 * The "Agora" slot: the task's card, "Você escolhe" when the next thing is a choice, or the chosen
 * option with "Trocar" (and the options again once pressed).
 */
function NowEntry({ entry, timeZone, now, choice }: { entry: Entry; timeZone: string; now: Date; choice: ChoiceContext }) {
  if (entry.kind === 'choice') return <ChoiceCard choiceDay={entry.choiceDay} options={entry.options} mode={choice.mode} />;
  const group = entry.group?.kind === 'one_of_three' ? entry.group : null;
  if (group && group.canChange && choice.changing === group.choiceDay.id) return <DayEntry entry={entry} timeZone={timeZone} choice={choice} />;
  return (
    <NowCard
      occurrence={entry.occurrence}
      timeZone={timeZone}
      now={now}
      mode={choice.mode}
      choice={group ? { group: group.title, canChange: group.canChange, onChange: () => choice.setChanging(group.choiceDay.id) } : undefined}
    />
  );
}

type MyDayProps = {
  childId: string;
  name: string;
  timeZone: string;
  mode: ChildMode;
  /** A guardian's phone in "Usar como [filho]" (ADR-019): the way out, and no reminders' permission. */
  childModeOf?: string;
};

/**
 * "Meu dia" (mapa-de-telas, colored layer): the greeting with the time, the period's banner, the
 * day's progress, the "Agora" card and the rest of the day by period, on the period's page. Updates
 * by itself (Realtime), on pull-to-refresh and when the day turns.
 */
export function MyDay({ childId, name, timeZone, mode, childModeOf }: MyDayProps) {
  const theme = useTheme();
  const router = useRouter();
  const now = useMinuteClock();
  const day = localDateIn(now, timeZone);
  const query = useGetChildDayQuery({ childId, day });
  const choiceQuery = useGetChildChoiceDaysQuery({ childId, day });
  useChildDayRealtime(childId);
  const [pulling, setPulling] = useState(false);
  const [showRest, setShowRest] = useState(false);
  const [changing, setChanging] = useState<string | null>(null);

  const period = dayPeriod(now, timeZone);

  const all = query.data ?? [];
  const choiceDays = choiceQuery.data ?? [];
  // Canceled ones leave the child's day: nothing to do and nothing to see (decisoes-de-produto).
  const visible = all.filter((occurrence) => occurrence.status !== 'canceled');
  // The choice groups (B4-4): an open "Escolha 1 de 3" is one entry; an order group follows the
  // child's order. The progress counts an open group once.
  const entries = arrangeChildDay(visible, choiceDays);
  const occurrences = countableOccurrences(visible, choiceDays);
  const nowEntry = pickNowOccurrence(entries, now);
  // The "Agora" one is not repeated in the list.
  const rest = entries.filter((entry) => entry.id !== nowEntry?.id);
  const orders = orderGroups(entries);
  // The reminders' permission is asked the first time something of today has a time still ahead.
  const hasTimedTask = planReminders({ occurrences: all, choiceDays, now, timeZone }).some((reminder) => reminder.kind !== 'paused');

  const choice: ChoiceContext = {
    mode,
    changing,
    setChanging,
    optionsOf: (choiceDay) =>
      all
        .filter(
          (item) =>
            item.task.choiceGroupId === choiceDay.groupId &&
            item.day === choiceDay.day &&
            (item.status === 'todo' || item.canceledReason === 'not_chosen'),
        )
        .sort((a, b) => (a.task.choicePosition ?? 0) - (b.task.choicePosition ?? 0)),
  };

  const refresh = async () => {
    setPulling(true);
    try {
      await Promise.all([query.refetch(), choiceQuery.refetch()]);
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
        {nowEntry ? (
          <NowEntry entry={nowEntry} timeZone={timeZone} now={now} choice={choice} />
        ) : (
          <EmptyState icon={occurrences.length === 0 ? 'sun' : 'star'} title={empty.title} description={empty.description} />
        )}
        {orders.map(({ choiceDay, items }) => (
          // A new key when the group changes elsewhere: the card starts again from the saved order.
          <OrderCard key={`${choiceDay.id}:${choiceDay.version}:${items.length}`} choiceDay={choiceDay} items={items} mode={mode} />
        ))}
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
            {restVisible ? <DayList entries={rest} timeZone={timeZone} choice={choice} /> : null}
          </View>
        ) : null}
      </>
    );
  };

  const { hour } = hourAndMinute(now, timeZone);
  return (
    <SafeAreaView testID="my-day" edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: theme.colors[theme.ambient.page] }]}>
      <ScrollView
        testID="my-day-scroll"
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} />}
        contentContainerStyle={{
          gap: theme.spacing[theme.simpleMode ? 'space-8' : 'space-6'],
          padding: theme.spacing['space-6'],
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing['space-3'] }}>
          <View style={{ flex: 1, minWidth: 0, gap: theme.spacing['space-1'] }}>
            <Text variant="title-xl">{text.greetings[greetingFor(period)](name)}</Text>
            <Text testID="my-day-clock" variant="body-lg" color="ink-muted">
              {text.clock(hour, formatHour(now, timeZone))}
            </Text>
          </View>
          {/* "Meu progresso" (B5-2), beside the balance until the Mapa tab (B5-3). */}
          <ProgressButton mode={mode} />
          {/* The bar of "Meu dia": the balance, live; a tap opens "Meus cristais" (B4-7). */}
          <CrystalBalanceButton childId={childId} />
          {childModeOf ? (
            <IconButton
              testID="child-mode-exit"
              icon="lock"
              variant="ghost"
              accessibilityLabel={messages.childMode.exitButton}
              onPress={() => router.push('/child-mode-exit')}
            />
          ) : null}
        </View>
        {/* Decoration: out in low stimulus and in the simple mode (preferencias.md); the tone stays. */}
        {theme.lowStimulus || theme.simpleMode ? null : <MyDayBanner period={period} mode={mode} />}
        {content()}
        {/* The reminders are of the child's own phone, never of a guardian's in the child's mode. */}
        {childModeOf ? null : <RemindersIntro hasTimedTask={hasTimedTask} />}
        {/* The child's own phone: a quiet way in for the guardians (B5-0), at the end, behind their password. */}
        {childModeOf ? null : (
          <Button
            testID="parents-area-open"
            variant="ghost"
            icon="lock"
            accessibilityHint={messages.parentsArea.openHint}
            onPress={() => router.push('/parent-login')}
          >
            {messages.parentsArea.open}
          </Button>
        )}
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
  return (
    <MyDay
      childId={profile.id}
      name={firstName}
      timeZone={family.timezone}
      mode={mode ?? 'child'}
      childModeOf={start.data.actingGuardian?.id}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
