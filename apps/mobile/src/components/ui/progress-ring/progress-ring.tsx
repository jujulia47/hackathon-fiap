import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/theme/theme-provider';

// The ring on a 100×100 grid, as the VisualTimer: the stroke is a tenth of the side.
const GRID = 100;
const STROKE = 10;
const RADIUS = (GRID - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export type ProgressRingProps = {
  done: number;
  total: number;
  /** What the screen reader says as the value, such as "2 de 6 feitas hoje". */
  valueText: string;
};

/**
 * The day's progress (progress-ring, 72dp): a ring that fills in forest, from the top, clockwise, on
 * a surface-sunken track, with "2/6" in the middle. One element for screen readers, a progress bar
 * with its value; the drawing and the number inside are hidden. No animation: it changes when a task
 * is done, so reduced motion needs nothing more.
 */
export function ProgressRing({ done, total, valueText }: ProgressRingProps) {
  const theme = useTheme();
  const side = theme.size['progress-ring'];
  const fraction = total > 0 ? Math.min(1, done / total) : 0;
  return (
    <View
      testID="progress-ring"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={valueText}
      accessibilityValue={{ min: 0, max: total, now: done, text: valueText }}
      style={{ width: side, height: side, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={side} height={side} viewBox={`0 0 ${GRID} ${GRID}`} style={{ position: 'absolute' }}>
        <Circle cx={GRID / 2} cy={GRID / 2} r={RADIUS} stroke={theme.colors['surface-sunken']} strokeWidth={STROKE} fill="none" />
        {fraction > 0 ? (
          <Circle
            testID="progress-ring-arc"
            cx={GRID / 2}
            cy={GRID / 2}
            r={RADIUS}
            stroke={theme.colors.forest}
            strokeWidth={STROKE}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${CIRCUMFERENCE * fraction} ${CIRCUMFERENCE}`}
            transform={`rotate(-90 ${GRID / 2} ${GRID / 2})`}
          />
        ) : null}
      </Svg>
      <Text variant="label" bold accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {`${done}/${total}`}
      </Text>
    </View>
  );
}
