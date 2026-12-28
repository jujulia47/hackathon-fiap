import { isPastTime, type ChildMode, type OccurrenceListItem } from '@hackathon/core';
import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { View } from 'react-native';

import { taskIconName } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { CategorySquare } from '@/components/ui/category-square';
import { CrystalChip } from '@/components/ui/crystal-chip';
import { Tag, TaskCard } from '@/components/ui/task-card';
import { Text } from '@/components/ui/text';
import { PostponeAction } from '@/features/postpone/components/postpone-action';
import { formatHour } from '@/lib/time/family-time';
import { useOccurrenceActionMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.myDay;

/** The tag of a postponed card: "Adiada para 19h" (decisoes-de-produto: a tag, not a status). */
function postponedTag(occurrence: OccurrenceListItem, timeZone: string): string | undefined {
  return occurrence.postponeCount > 0 ? text.postponedTag(formatHour(new Date(occurrence.scheduledAt), timeZone)) : undefined;
}

function useOpenTask(id: string) {
  const router = useRouter();
  return () => router.push({ pathname: '/task/[id]', params: { id } });
}

type DayOccurrenceProps = {
  occurrence: OccurrenceListItem;
  timeZone: string;
};

/** One occurrence in the day's list: a row of the period's card (not framed), that opens the task. */
export function DayOccurrence({ occurrence, timeZone }: DayOccurrenceProps) {
  const open = useOpenTask(occurrence.id);
  const { task } = occurrence;
  return (
    <TaskCard
      testID={`occurrence-${occurrence.id}`}
      framed={false}
      category={task.category}
      icon={taskIconName(task)}
      title={task.title}
      time={formatHour(new Date(occurrence.scheduledAt), timeZone)}
      postponedTo={postponedTag(occurrence, timeZone)}
      status={occurrence.status}
      crystals={occurrence.crystals}
      needsConfirmation={occurrence.needsConfirmation}
      onPress={open}
      accessibilityHint={text.openTaskHint}
    />
  );
}

/** What the "Agora" card says (docs/design-system README, tom de voz), by the occurrence's case. */
function toneOf(occurrence: OccurrenceListItem, now: Date, mode: ChildMode): string {
  const tone = text.tone[mode];
  switch (occurrence.status) {
    case 'in_progress':
      return tone.inProgress;
    case 'paused':
      return tone.paused;
    case 'in_review':
      return tone.inReview;
    default:
      return isPastTime(occurrence, now) ? tone.pastTime : tone.upcoming;
  }
}

type NowStatus = keyof typeof text.nowAction;
const isNowStatus = (status: string): status is NowStatus => status in text.nowAction;

/**
 * The button of the "Agora" card: "Começar" starts the task and "Retomar" resumes it, then both open
 * it; "Continuar" and "Ajustar" open it (adjusting happens there, with the guardians' note). If the
 * action fails (the guardians canceled it meanwhile), the task screen opens all the same and shows
 * what it is now. One action at a time: a second tap while it runs does nothing.
 */
function NowAction({ occurrence }: { occurrence: OccurrenceListItem }) {
  const open = useOpenTask(occurrence.id);
  const [run, { isLoading }] = useOccurrenceActionMutation();
  const busy = useRef(false);
  const status = occurrence.status;
  if (!isNowStatus(status)) return null;
  const action = status === 'todo' ? 'start' : status === 'paused' ? 'resume' : null;

  const press = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (action) await run({ occurrenceId: occurrence.id, action }).unwrap();
    } catch {
      // The task screen reads the occurrence again and shows its state.
    } finally {
      busy.current = false;
      open();
    }
  };

  const loadingText = status === 'todo' ? text.nowActionBusy.todo : status === 'paused' ? text.nowActionBusy.paused : undefined;
  return (
    <Button size="lg" block onPress={() => void press()} loading={isLoading} loadingText={loadingText}>
      {text.nowAction[status]}
    </Button>
  );
}

type NowCardProps = DayOccurrenceProps & {
  now: Date;
  mode: ChildMode;
  /** A chosen option of "Escolha 1 de 3": the group's name and "Trocar" while it was not started. */
  choice?: { group: string; canChange: boolean; onChange: () => void };
};

/**
 * The "Agora" card (pickNowOccurrence): a 2px border in the period's accent, the "AGORA" band in the
 * period's band, the category's large square, the title, "Escola · 3 etapas · às 15h", the tone
 * sentence, the action button and the crystals. Not one big button: it holds a button of its own.
 */
export function NowCard({ occurrence, timeZone, now, mode, choice }: NowCardProps) {
  const theme = useTheme();
  const { task } = occurrence;
  const tone = toneOf(occurrence, now, mode);
  const note = occurrence.status === 'in_review' && occurrence.revisionNote ? text.reviewNote(occurrence.revisionNote) : null;
  const hour = formatHour(new Date(occurrence.scheduledAt), timeZone);
  const details = text.nowDetails(
    [
      messages.categories[task.category],
      task.stepCount > 0 ? text.steps(task.stepCount) : null,
      occurrence.postponeCount > 0 ? null : text.at(hour),
    ].filter((part): part is string => part !== null),
  );
  const pending = occurrence.status === 'awaiting_confirmation';

  return (
    <View
      testID="now-card"
      style={{
        overflow: 'hidden',
        borderRadius: theme.radius['radius-lg'],
        borderWidth: theme.borderWidth['border-thick'],
        borderColor: theme.colors[theme.ambient.accent],
        backgroundColor: theme.colors['surface-card'],
      }}
    >
      <View
        testID="now-band"
        style={{
          paddingVertical: theme.spacing['space-2'],
          paddingHorizontal: theme.spacing['space-4'],
          backgroundColor: theme.colors[theme.ambient.band],
        }}
      >
        {/* Upper case on screen; the screen reader reads the word ("Agora"), not letter by letter. */}
        <Text variant="label" bold color={theme.ambient.bandInk} accessibilityLabel={text.now}>
          {text.now.toUpperCase()}
        </Text>
      </View>
      <View style={{ gap: theme.spacing['space-4'], padding: theme.spacing['space-4'] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-3'] }}>
          <CategorySquare category={task.category} icon={taskIconName(task)} size="lg" />
          <View style={{ flex: 1, minWidth: 0, gap: theme.spacing['space-1'] }}>
            <Text variant="title-lg">{task.title}</Text>
            <Text variant="body" color="ink-muted">
              {details}
            </Text>
            {occurrence.postponeCount > 0 ? <Tag>{text.postponedTag(hour)}</Tag> : null}
          </View>
        </View>
        <View style={{ gap: theme.spacing['space-1'] }}>
          <Text variant="body-lg">{tone}</Text>
          {note ? <Text variant="body">{note}</Text> : null}
          {choice ? (
            <Text variant="label" color="ink-muted">
              {messages.myDay.choice.chosenFrom(choice.group)}
            </Text>
          ) : null}
        </View>
        <NowAction occurrence={occurrence} />
        <PostponeAction occurrence={occurrence} mode={mode} timeZone={timeZone} />
        {choice?.canChange ? (
          <Button variant="secondary" block onPress={choice.onChange} accessibilityHint={messages.myDay.choice.changeHint}>
            {messages.myDay.choice.change}
          </Button>
        ) : null}
        {occurrence.crystals > 0 ? (
          <CrystalChip amount={occurrence.crystals} variant={pending ? 'pending' : 'balance'} />
        ) : null}
      </View>
    </View>
  );
}
