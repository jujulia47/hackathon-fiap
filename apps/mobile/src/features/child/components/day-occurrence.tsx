import { isPastTime, type ChildMode, type OccurrenceListItem } from '@hackathon/core';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { taskIconName } from '@/components/icons';
import { TaskCard } from '@/components/ui/task-card';
import { Text } from '@/components/ui/text';
import { formatHour } from '@/features/child/lib/family-time';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.myDay;

/** The time of a card: "às 19h", or the dashed tag "adiada para 19h" once it was postponed. */
function timeOf(occurrence: OccurrenceListItem, timeZone: string): { time?: string; tag?: string } {
  const hour = formatHour(new Date(occurrence.scheduledAt), timeZone);
  // Postponing writes the new time in scheduled_at and counts it (decisoes-de-produto: Estados).
  return occurrence.postponeCount > 0 ? { tag: text.postponedTo(hour) } : { time: text.at(hour) };
}

function useOpenTask(id: string) {
  const router = useRouter();
  return () => router.push({ pathname: '/task/[id]', params: { id } });
}

type DayOccurrenceProps = {
  occurrence: OccurrenceListItem;
  timeZone: string;
};

/** One occurrence in the day's line: a TaskCard that opens the task. */
export function DayOccurrence({ occurrence, timeZone }: DayOccurrenceProps) {
  const open = useOpenTask(occurrence.id);
  const { task } = occurrence;
  return (
    <TaskCard
      testID={`occurrence-${occurrence.id}`}
      icon={taskIconName(task)}
      title={task.title}
      {...timeOf(occurrence, timeZone)}
      steps={task.stepCount > 0 ? text.steps(task.stepCount) : undefined}
      status={occurrence.status}
      crystals={occurrence.crystals}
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

type NowCardProps = DayOccurrenceProps & { now: Date; mode: ChildMode };

/** The "Agora" card: the one occurrence to look at (pickNowOccurrence), larger, with the tone sentence. */
export function NowCard({ occurrence, timeZone, now, mode }: NowCardProps) {
  const theme = useTheme();
  const open = useOpenTask(occurrence.id);
  const { task } = occurrence;
  const tone = toneOf(occurrence, now, mode);
  const note = occurrence.status === 'in_review' && occurrence.revisionNote ? text.reviewNote(occurrence.revisionNote) : null;
  return (
    <TaskCard
      testID="now-card"
      variant="now"
      eyebrow={text.now}
      icon={taskIconName(task)}
      title={task.title}
      {...timeOf(occurrence, timeZone)}
      steps={task.stepCount > 0 ? text.steps(task.stepCount) : undefined}
      status={occurrence.status}
      crystals={occurrence.crystals}
      onPress={open}
      accessibilityHint={text.openTaskHint}
      extraLabel={[tone, note].filter(Boolean).join(' ')}
    >
      <View style={{ gap: theme.spacing['space-1'] }}>
        <Text variant="body-lg">{tone}</Text>
        {note ? <Text variant="body">{note}</Text> : null}
      </View>
    </TaskCard>
  );
}
