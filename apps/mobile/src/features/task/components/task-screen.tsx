import {
  completionMessage,
  isPastTime,
  nextStepIndex,
  pendingStepCount,
  type ChildMode,
  type CompletionMessage,
  type OccurrenceDetail,
} from '@hackathon/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { taskIconName } from '@/components/icons';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { CategorySquare } from '@/components/ui/category-square';
import { Celebration } from '@/components/ui/celebration';
import { CrystalChip } from '@/components/ui/crystal-chip';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { StepList } from '@/components/ui/step-list';
import { Tag } from '@/components/ui/task-card';
import { Text } from '@/components/ui/text';
import { VisualTimer } from '@/components/ui/visual-timer';
import { PostponeAction } from '@/features/postpone/components/postpone-action';
import { FocusMode } from '@/features/task/components/focus-mode';
import { useOccurrenceRealtime } from '@/features/task/hooks/use-occurrence-realtime';
import { useSuggestedTimer, type SuggestedTimer } from '@/features/task/hooks/use-suggested-timer';
import { useTaskActions, type PendingAction } from '@/features/task/hooks/use-task-actions';
import { useMinuteClock } from '@/hooks/use-minute-clock';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useFinishFocusMutation, useGetOccurrenceQuery, useGetStartStateQuery, type OccurrenceActionName } from '@/lib/store';
import { formatHour } from '@/lib/time/family-time';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.task;

const isRunning = (pending: PendingAction, action: OccurrenceActionName) =>
  pending?.kind === 'action' && pending.action === action;

/** The category's square, title, time, status and crystals of the occurrence. */
function TaskHeader({ occurrence, timeZone }: { occurrence: OccurrenceDetail; timeZone: string }) {
  const theme = useTheme();
  const hour = formatHour(new Date(occurrence.scheduledAt), timeZone);
  return (
    <View style={{ gap: theme.spacing['space-3'] }}>
      <CategorySquare category={occurrence.task.category} icon={taskIconName(occurrence.task)} size="lg" />
      <Text variant="title-xl">{occurrence.task.title}</Text>
      {occurrence.postponeCount > 0 ? (
        <Tag>{messages.myDay.postponedTag(hour)}</Tag>
      ) : (
        <Text variant="body-lg" color="ink-muted">
          {messages.myDay.at(hour)}
        </Text>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing['space-2'] }}>
        <StatusBadge status={occurrence.status} />
        {occurrence.crystals > 0 ? (
          <CrystalChip
            amount={occurrence.crystals}
            variant={occurrence.status === 'awaiting_confirmation' ? 'pending' : 'balance'}
          />
        ) : null}
      </View>
    </View>
  );
}

/** The clock and the button that holds or resumes it. */
function TimerBlock({ timer, taskRunning }: { timer: SuggestedTimer; taskRunning: boolean }) {
  const theme = useTheme();
  if (!timer.visible) return null;
  const canToggle = taskRunning && timer.remainingSeconds > 0;
  return (
    <View style={{ alignItems: 'center', gap: theme.spacing['space-3'] }}>
      <VisualTimer totalSeconds={timer.totalSeconds} remainingSeconds={timer.remainingSeconds} paused={timer.paused} />
      {canToggle ? (
        <Button variant="ghost" align="center" icon={timer.heldByChild ? 'play' : 'pause'} onPress={timer.heldByChild ? timer.resume : timer.pause}>
          {timer.heldByChild ? text.timer.resume : text.timer.pause}
        </Button>
      ) : null}
    </View>
  );
}

type GuidedTaskProps = {
  occurrenceId: string;
  timeZone: string;
  mode: ChildMode;
};

/**
 * The guided task (mapa-de-telas: /task/[id]): what the child does with one occurrence, by its
 * status. Each action is a database function (ADR-004); the screen follows the occurrence in real
 * time (ADR-009), so an approval, a review or a cancel by the guardians shows without reloading.
 */
export function GuidedTask({ occurrenceId, timeZone, mode }: GuidedTaskProps) {
  const theme = useTheme();
  const router = useRouter();
  const now = useMinuteClock();
  const query = useGetOccurrenceQuery(occurrenceId);
  useOccurrenceRealtime(occurrenceId);
  const actions = useTaskActions(occurrenceId, () => void query.refetch());
  const occurrence = query.data;
  const taskRunning = occurrence?.status === 'in_progress';
  const timer = useSuggestedTimer(occurrenceId, occurrence?.task.timerMinutes ?? null, taskRunning);
  const [focus, setFocus] = useState(false);
  // Concentração (B5-1): a badge, said nowhere on this screen; a failure changes nothing here.
  const [finishFocus] = useFinishFocusMutation();
  const [confirming, setConfirming] = useState(false);
  const [celebration, setCelebration] = useState<CompletionMessage | null>(null);
  const [dismissedHelp, setDismissedHelp] = useState<string | null>(null);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  const frame = (children: ReactNode) => (
    <SafeAreaView testID="task-screen" style={[styles.screen, { backgroundColor: theme.colors[theme.ambient.page] }]}>
      <ScrollView contentContainerStyle={{ gap: theme.spacing['space-6'], padding: theme.spacing['space-6'] }}>
        <Button variant="ghost" icon="back" onPress={back}>
          {text.back}
        </Button>
        {children}
      </ScrollView>
    </SafeAreaView>
  );

  if (!occurrence) {
    if (query.isError) {
      const error = asRepositoryError(query.error);
      if (error.kind === 'rule' && error.code === 'not_found') return frame(<EmptyState icon="search" title={text.notFound} />);
      return frame(<ErrorState title={text.loadError} onRetry={() => void query.refetch()} />);
    }
    return frame(<LoadingState label={text.loading} lines={5} />);
  }

  const { steps } = occurrence.task;
  const done = occurrence.completedStepPositions;
  const currentIndex = nextStepIndex(steps, done);
  const currentStep = currentIndex === null ? null : (steps[currentIndex]?.text ?? null);
  const stepsLeft = pendingStepCount(steps, done);
  const { pending } = actions;

  const act = async (action: OccurrenceActionName) => {
    const result = await actions.act(action);
    // Starting or resuming the task starts its clock again.
    if (result && (action === 'start' || action === 'resume')) timer.resume();
    return result;
  };

  const complete = async () => {
    if (stepsLeft > 0 && !confirming) {
      setConfirming(true);
      return;
    }
    const message = completionMessage(occurrence);
    const result = await actions.act('complete');
    setConfirming(false);
    if (result) setCelebration(message);
  };

  const askHelp = async () => {
    const position = currentIndex === null ? null : (steps[currentIndex]?.position ?? null);
    const request = await actions.askHelp(position);
    // The clock holds by itself; the child can resume it and keep trying.
    if (request) timer.pause();
  };

  const stopFocus = async () => {
    await actions.act('pause');
    setFocus(false);
  };

  if (focus && taskRunning) {
    return (
      <FocusMode
        title={occurrence.task.title}
        currentStep={currentStep}
        hasSteps={steps.length > 0}
        timer={timer}
        stopping={isRunning(pending, 'pause')}
        onStop={() => void stopFocus()}
        onTimeUp={() => void finishFocus(occurrenceId)}
      />
    );
  }

  const latestHelp = occurrence.helpRequests.at(-1);
  const helpOpen = latestHelp !== undefined && latestHelp.attendedAt === null;
  const helpArrived = latestHelp !== undefined && latestHelp.attendedAt !== null && latestHelp.id !== dismissedHelp;
  const working = occurrence.status === 'in_progress' || occurrence.status === 'paused';

  const stepItems = steps.map((step) => ({ key: step.position, text: step.text, done: done.includes(step.position) }));

  const body = () => {
    if (celebration) {
      const key = celebration.key;
      return (
        <>
          <Celebration title={text.completion[key](celebration.crystals)} description={text.completionNote[key]} />
          <Button size="lg" block onPress={back}>
            {text.back}
          </Button>
        </>
      );
    }
    switch (occurrence.status) {
      case 'todo':
        return (
          <>
            {isPastTime(occurrence, now) ? <Text variant="body-lg">{text.pastTime}</Text> : null}
            <Button size="lg" block onPress={() => void act('start')} loading={isRunning(pending, 'start')} loadingText={text.starting}>
              {text.start}
            </Button>
            <PostponeAction occurrence={occurrence} mode={mode} timeZone={timeZone} />
          </>
        );
      case 'in_progress':
        return (
          <>
            {steps.length > 0 ? (
              <View style={{ gap: theme.spacing['space-3'] }}>
                <Text variant="title-md">{text.steps}</Text>
                <StepList
                  steps={stepItems}
                  currentIndex={currentIndex}
                  busyIndex={pending?.kind === 'step' ? pending.index : null}
                  onToggle={(index) => {
                    const step = stepItems[index];
                    if (step) void actions.toggleStep(index, step.key, !step.done);
                  }}
                />
              </View>
            ) : null}
            <TimerBlock timer={timer} taskRunning={taskRunning} />
            <Button variant="help" block icon="hand" onPress={() => void askHelp()} loading={pending?.kind === 'help'} loadingText={text.askingHelp}>
              {text.askHelp}
            </Button>
            <Button variant="secondary" block icon="focus" onPress={() => setFocus(true)}>
              {text.focus}
            </Button>
            <Button variant="secondary" block icon="pause" onPress={() => void act('pause')} loading={isRunning(pending, 'pause')} loadingText={text.pausing}>
              {text.pause}
            </Button>
            {confirming ? (
              <View
                testID="complete-confirm"
                style={{
                  gap: theme.spacing['space-3'],
                  padding: theme.spacing['space-4'],
                  borderRadius: theme.radius['radius-lg'],
                  borderWidth: theme.borderWidth['border-thin'],
                  borderColor: theme.colors[theme.ambient.line],
                  backgroundColor: theme.colors['surface-card'],
                }}
              >
                <Text variant="body-lg" accessibilityLiveRegion="polite">
                  {text.stepsLeft(stepsLeft)}
                </Text>
                <Button size="lg" block onPress={() => void complete()} loading={isRunning(pending, 'complete')} loadingText={text.completing}>
                  {text.completeAnyway}
                </Button>
                <Button variant="ghost" block onPress={() => setConfirming(false)}>
                  {text.keepGoing}
                </Button>
              </View>
            ) : (
              <Button size="lg" block onPress={() => void complete()} loading={isRunning(pending, 'complete')} loadingText={text.completing}>
                {text.complete}
              </Button>
            )}
          </>
        );
      case 'paused':
        return (
          <>
            <Text variant="body-lg">{text.pausedNote}</Text>
            {steps.length > 0 ? <StepList steps={stepItems} currentIndex={currentIndex} /> : null}
            <TimerBlock timer={timer} taskRunning={false} />
            <Button size="lg" block onPress={() => void act('resume')} loading={isRunning(pending, 'resume')} loadingText={text.resuming}>
              {text.resume}
            </Button>
            <PostponeAction occurrence={occurrence} mode={mode} timeZone={timeZone} />
          </>
        );
      case 'in_review':
        return (
          <>
            <View style={{ gap: theme.spacing['space-2'] }}>
              <Text variant="title-md">{text.review[mode]}</Text>
              {occurrence.revisionNote ? <Text variant="body-lg">{messages.myDay.reviewNote(occurrence.revisionNote)}</Text> : null}
            </View>
            <Button size="lg" block onPress={() => void act('adjust')} loading={isRunning(pending, 'adjust')} loadingText={text.adjusting}>
              {text.adjust}
            </Button>
          </>
        );
      default:
        return <Text variant="body-lg">{text.readOnly[mode][occurrence.status]}</Text>;
    }
  };

  return frame(
    <>
      <TaskHeader occurrence={occurrence} timeZone={timeZone} />
      {actions.error ? (
        <AlertBanner tone="error" message={errorMessage(actions.error)} onDismiss={actions.clearError} focusOnMount />
      ) : null}
      {working && helpOpen ? <AlertBanner tone="help" message={text.helpRequested} /> : null}
      {working && helpArrived ? (
        <AlertBanner tone="success" message={text.helpArrived} onDismiss={() => setDismissedHelp(latestHelp.id)} />
      ) : null}
      {body()}
    </>,
  );
}

/** /task/[id]: the guided task of the signed-in child. The (child) layout already checked the session. */
export function TaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const start = useGetStartStateQuery();
  if (start.data?.status !== 'child' || !id) return null;
  const { family, mode } = start.data.context;
  return <GuidedTask occurrenceId={id} timeZone={family.timezone} mode={mode ?? 'child'} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
