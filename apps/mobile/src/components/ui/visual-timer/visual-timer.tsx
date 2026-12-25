import { remainingMinutesToAnnounce } from '@hackathon/core';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.task.timer;

// The ring on a 100×100 grid: its stroke is a tenth of the side, so it scales with the clock.
const GRID = 100;
const STROKE = 10;
const RADIUS = (GRID - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export type VisualTimerProps = {
  totalSeconds: number;
  remainingSeconds: number;
  /** Paused: the ring in line-strong and "Pausado". */
  paused?: boolean;
  /** lg: the focus mode's clock. */
  size?: 'md' | 'lg';
};

/** "1:45": minutes and seconds. */
function clock(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/**
 * The suggested time (docs/design-system/components/VisualTimer): a ring that empties, with the time
 * left in the middle. No red and no alarm: at zero the ring is full in forest and it says "Continue
 * no seu ritmo." The ring changes in steps, without animation, so reduced motion changes nothing.
 * Screen readers hear "Tempo sugerido, Faltam 5 minutos": whole minutes, so the value changes once
 * a minute, never every second.
 */
export function VisualTimer({ totalSeconds, remainingSeconds, paused = false, size = 'md' }: VisualTimerProps) {
  const theme = useTheme();
  const finished = remainingSeconds <= 0;
  const fraction = totalSeconds > 0 ? Math.min(1, remainingSeconds / totalSeconds) : 0;
  // Two state-art sizes (96) for the task, three for the focus mode: the clock is its main content.
  const side = theme.size['state-art'] * (size === 'lg' ? 3 : 2);
  const ringColor = finished ? 'forest' : paused ? 'line-strong' : 'primary';
  const spoken = finished ? text.finished : text.remaining(remainingMinutesToAnnounce(remainingSeconds));

  return (
    <View
      testID="visual-timer"
      accessible
      accessibilityRole="timer"
      accessibilityLabel={text.label}
      accessibilityValue={{ text: paused && !finished ? `${spoken}. ${text.paused}` : spoken }}
      style={{ alignItems: 'center', gap: theme.spacing['space-2'] }}
    >
      <View style={{ width: side, height: side, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={side} height={side} viewBox={`0 0 ${GRID} ${GRID}`} style={{ position: 'absolute' }}>
          <Circle cx={GRID / 2} cy={GRID / 2} r={RADIUS} stroke={theme.colors['surface-sunken']} strokeWidth={STROKE} fill="none" />
          <Circle
            testID="visual-timer-ring"
            cx={GRID / 2}
            cy={GRID / 2}
            r={RADIUS}
            stroke={theme.colors[ringColor]}
            strokeWidth={STROKE}
            fill="none"
            strokeLinecap="round"
            // Full at zero; otherwise the part of the time still left, from the top, clockwise.
            strokeDasharray={`${CIRCUMFERENCE * (finished ? 1 : fraction)} ${CIRCUMFERENCE}`}
            transform={`rotate(-90 ${GRID / 2} ${GRID / 2})`}
          />
        </Svg>
        <Text variant="title-xl" align="center">
          {finished ? '0:00' : clock(remainingSeconds)}
        </Text>
      </View>
      <Text variant="body-lg" align="center" color={finished ? 'ink' : 'ink-muted'} bold={finished}>
        {finished ? text.finished : paused ? text.paused : text.label}
      </Text>
    </View>
  );
}
