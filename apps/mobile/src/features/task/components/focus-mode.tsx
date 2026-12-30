import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { VisualTimer } from '@/components/ui/visual-timer';
import type { SuggestedTimer } from '@/features/task/hooks/use-suggested-timer';
import { endFocus, startFocus } from '@/lib/reminders/focus-state';
import { clock } from '@/lib/time/clock';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.task;

type FocusModeProps = {
  title: string;
  /** The step to do now; null when the task has none left. */
  currentStep: string | null;
  hasSteps: boolean;
  timer: SuggestedTimer;
  stopping: boolean;
  onStop: () => void;
  /** B5-1: the focus mode was open, with time left, until the suggested time ended (Concentração). */
  onTimeUp?: () => void;
};

/**
 * Focus mode (decisoes-de-produto: Experiência): the whole screen for the title, the step of now, the
 * clock and "Parar", which only pauses. The screen stays on while it is open, and nothing else of the
 * app shows here (its notices wait for the task screen). "Parar" comes first, so a screen reader
 * reaches it before anything else. While it is open the app's reminders do not show (B4-6); the ones
 * that fell inside it come once more right after, if the task is still to do. Open until the
 * suggested time ends, it tells the screen (onTimeUp): the child earns Concentração (B5-1).
 */
export function FocusMode({ title, currentStep, hasSteps, timer, stopping, onStop, onTimeUp }: FocusModeProps) {
  useKeepAwake();
  useEffect(() => {
    startFocus(clock.now());
    return () => endFocus(clock.now());
  }, []);
  // Concentração (B5-1): only a focus mode opened with time left, that stays open until it ends; once.
  const [hadTimeLeft] = useState(() => timer.visible && timer.remainingSeconds > 0);
  const timeUpSaid = useRef(false);
  const timeUp = timer.visible && timer.remainingSeconds === 0;
  useEffect(() => {
    if (!timeUp || !hadTimeLeft || timeUpSaid.current) return;
    timeUpSaid.current = true;
    onTimeUp?.();
  }, [timeUp, hadTimeLeft, onTimeUp]);
  const theme = useTheme();
  return (
    <SafeAreaView testID="focus-mode" style={[styles.screen, { backgroundColor: theme.colors[theme.ambient.page] }]}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, gap: theme.spacing['space-8'], padding: theme.spacing['space-6'] }}>
        <Button variant="secondary" size="lg" block onPress={onStop} loading={stopping} loadingText={text.stopping}>
          {text.stop}
        </Button>
        <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: theme.spacing['space-6'] }}>
          <Text variant="title-lg" align="center">
            {title}
          </Text>
          {hasSteps ? (
            <View
              accessible
              accessibilityLabel={currentStep ? `${text.currentStep}: ${currentStep}` : text.allStepsDone}
              style={{ alignItems: 'center', gap: theme.spacing['space-2'] }}
            >
              {currentStep ? (
                <Text variant="label" bold color="primary-ink" align="center">
                  {text.currentStep}
                </Text>
              ) : null}
              <Text variant="title-xl" align="center">
                {currentStep ?? text.allStepsDone}
              </Text>
            </View>
          ) : null}
          {timer.visible ? (
            <VisualTimer size="lg" totalSeconds={timer.totalSeconds} remainingSeconds={timer.remainingSeconds} paused={timer.paused} />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
