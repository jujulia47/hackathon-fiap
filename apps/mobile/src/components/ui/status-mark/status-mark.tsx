import type { OccurrenceStatus } from '@hackathon/core';
import { View } from 'react-native';

import { Icon } from '@/components/icons';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

/** What the mark says, for the screen reader and the card's label: "Feita", "Esperando conferência"… */
export function statusMarkLabel(status: OccurrenceStatus): string {
  if (status === 'done') return messages.statusMark.done;
  if (status === 'awaiting_confirmation') return messages.statusMark.awaiting_confirmation;
  if (status === 'todo') return messages.statusMark.todo;
  return messages.occurrenceStatus[status];
}

/**
 * The mark at the right of a TaskCard (status-mark, 30dp): green with a check (done), dashed gold
 * with the crystal (crystals on the way, awaiting confirmation), an empty outline (still to do: to
 * do, in progress, paused, in review). Not done and canceled show their status as text in ink-muted,
 * never a color of failure. Never color alone: the check, the crystal and the dashes tell them apart.
 */
export function StatusMark({ status }: { status: OccurrenceStatus }) {
  const theme = useTheme();
  const label = statusMarkLabel(status);
  if (status === 'not_done' || status === 'canceled') {
    return (
      <Text testID="status-mark" variant="caption" color="ink-muted" accessibilityLabel={label}>
        {label}
      </Text>
    );
  }
  const side = theme.size['status-mark'];
  const done = status === 'done';
  const awaiting = status === 'awaiting_confirmation';
  return (
    <View
      testID="status-mark"
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{
        width: side,
        height: side,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: theme.radius['radius-pill'],
        borderWidth: theme.borderWidth[awaiting ? 'border-thick' : 'border-thin'],
        borderStyle: awaiting ? 'dashed' : 'solid',
        borderColor: theme.colors[done ? 'forest' : awaiting ? 'gold' : 'line-strong'],
        backgroundColor: done ? theme.colors.forest : 'transparent',
      }}
    >
      {done ? <Icon name="check" size="icon-sm" color="on-forest" /> : null}
      {awaiting ? <Icon name="crystal" size="icon-sm" color="gold" /> : null}
    </View>
  );
}
