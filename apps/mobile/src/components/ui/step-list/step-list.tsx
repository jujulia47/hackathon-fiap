import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

export type StepListItem = {
  /** Stable key (the step's position). */
  key: number;
  text: string;
  done: boolean;
};

export type StepListProps = {
  steps: StepListItem[];
  /** The step to do now: primary border and bold text. Null when all are done. */
  currentIndex: number | null;
  /** Makes each step a checkbox. Without it the list only shows what is done (a paused task). */
  onToggle?: (index: number) => void;
  /** The step whose change is being saved: a spinner in its box, presses ignored. */
  busyIndex?: number | null;
  /** Ignores presses on every step (another action is running). */
  disabled?: boolean;
};

/**
 * Steps of the guided task (docs/design-system/components/StepList), in body-lg. Done: a forest box
 * with a check and the text in ink-muted, not struck, so it stays legible. Current: primary border
 * and bold. The others: their number in the box. Done is told by the check's shape and by the
 * checkbox state, never by the color alone. Each step is a checkbox of 48dp or more, text included.
 */
export function StepList({ steps, currentIndex, onToggle, busyIndex = null, disabled = false }: StepListProps) {
  const theme = useTheme();
  const box = theme.size['icon-md'];
  return (
    <View style={{ gap: theme.spacing['space-2'] }}>
      {steps.map((step, index) => {
        const current = index === currentIndex;
        const busy = index === busyIndex;
        // The current step says so out loud too: the border and the bold are not seen by a screen reader.
        const stepLabel = messages.task.stepLabel(index + 1, steps.length, step.text);
        const label = current ? `${stepLabel}. ${messages.task.currentStep}` : stepLabel;
        const content = (
          <>
            <View
              style={{
                width: box,
                height: box,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: theme.radius['radius-sm'],
                borderWidth: theme.borderWidth['border-thick'],
                borderColor: theme.colors[step.done ? 'forest' : current ? 'primary' : 'line-strong'],
                backgroundColor: theme.colors[step.done ? 'forest' : 'surface-card'],
              }}
            >
              {busy ? (
                <Spinner color={step.done ? 'on-forest' : 'ink'} />
              ) : step.done ? (
                <Icon name="check" size="icon-sm" color="on-forest" />
              ) : (
                <Text variant="caption" bold>
                  {String(index + 1)}
                </Text>
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: theme.spacing['space-1'] }}>
              {current ? (
                <Text variant="caption" bold color="primary-ink">
                  {messages.task.currentStep}
                </Text>
              ) : null}
              <Text variant="body-lg" bold={current} color={step.done ? 'ink-muted' : 'ink'}>
                {step.text}
              </Text>
            </View>
          </>
        );
        const rowStyle = {
          flexDirection: 'row' as const,
          alignItems: 'center' as const,
          gap: theme.spacing['space-3'],
          minHeight: theme.size['tap-target'],
          paddingVertical: theme.spacing['space-2'],
          paddingHorizontal: theme.spacing['space-3'],
          borderRadius: theme.radius['radius-md'],
          borderWidth: theme.borderWidth[current ? 'border-thick' : 'border-thin'],
          borderColor: theme.colors[current ? 'primary' : 'line'],
          backgroundColor: theme.colors['surface-card'],
        };
        if (!onToggle) {
          return (
            <View
              key={step.key}
              testID={`step-${index}`}
              accessible
              accessibilityRole="checkbox"
              accessibilityLabel={label}
              accessibilityState={{ checked: step.done, disabled: true }}
              style={rowStyle}
            >
              {content}
            </View>
          );
        }
        return (
          <Pressable
            key={step.key}
            testID={`step-${index}`}
            accessibilityRole="checkbox"
            accessibilityLabel={label}
            accessibilityState={{ checked: step.done, busy, disabled }}
            disabled={disabled || busy}
            onPress={() => onToggle(index)}
            style={rowStyle}
          >
            {content}
          </Pressable>
        );
      })}
    </View>
  );
}
