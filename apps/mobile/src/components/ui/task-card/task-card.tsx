import type { OccurrenceStatus } from '@hackathon/core';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { CrystalChip } from '@/components/ui/crystal-chip';
import { StatusBadge } from '@/components/ui/status-badge';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

export type TaskCardProps = {
  icon: IconName;
  title: string;
  /** "às 19h". Left out when a tag such as "adiada para 19h" already says the time. */
  time?: string;
  status: OccurrenceStatus;
  crystals: number;
  /** "3 etapas"; left out when the task has none. */
  steps?: string;
  /** A Tag in the place of the time, such as "adiada para 19h". */
  tag?: string;
  /** now: the "Agora" card, larger, with a 2px primary border. */
  variant?: 'default' | 'now';
  /** Above the title, in the "Agora" card. */
  eyebrow?: string;
  /** The tone sentence and anything else under the details. */
  children?: ReactNode;
  /** What the children say, for the screen reader (the card is read as one button). */
  extraLabel?: string;
  onPress: () => void;
  accessibilityHint?: string;
  testID?: string;
};

/** Ink of the title: muted for a not done or canceled occurrence (never error), struck when canceled. */
const isMuted = (status: OccurrenceStatus) => status === 'not_done' || status === 'canceled';

/**
 * Tag (docs/design-system StatusBadge): dashed line border, something more about the item, never a
 * status. Example: "adiada para 19h".
 */
export function Tag({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingVertical: theme.spacing['space-1'],
        paddingHorizontal: theme.spacing['space-2'],
        borderRadius: theme.radius['radius-pill'],
        borderWidth: theme.borderWidth['border-thin'],
        borderStyle: 'dashed',
        borderColor: theme.colors['line-strong'],
      }}
    >
      <Text variant="caption" bold>
        {children}
      </Text>
    </View>
  );
}

/**
 * One occurrence (docs/design-system/components/TaskCard): the task's icon in a frame, the title,
 * the time, the status (always icon and text), the crystals and the steps. The whole card opens the
 * task. Everything wraps instead of being cut: the status and the crystals sit under the title, so
 * nothing competes with it for the width at reading level 4.
 */
export function TaskCard({
  icon,
  title,
  time,
  status,
  crystals,
  steps,
  tag,
  variant = 'default',
  eyebrow,
  children,
  extraLabel,
  onPress,
  accessibilityHint,
  testID,
}: TaskCardProps) {
  const theme = useTheme();
  const now = variant === 'now';
  const done = status === 'done';
  const muted = isMuted(status);
  // The frame: icon-lg (40) plus space-2 around = tap-target-lg (56).
  const frame = theme.size['tap-target-lg'];
  const pending = status === 'awaiting_confirmation';
  // One button, read in the order it is seen. The chip's own label is kept for the crystals.
  const label = [
    eyebrow,
    title,
    tag ?? time,
    steps,
    messages.occurrenceStatus[status],
    crystals > 0 ? (pending ? messages.ui.crystalsPendingLabel(crystals) : messages.ui.crystals(crystals)) : undefined,
    extraLabel,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: theme.spacing['space-3'],
        padding: theme.spacing[now ? 'space-6' : 'space-4'],
        borderRadius: theme.radius['radius-lg'],
        // Not done and canceled sit on the page's color, as in the spec; never red.
        backgroundColor: theme.colors[muted ? 'surface-page' : 'surface-card'],
        borderWidth: theme.borderWidth[now ? 'border-thick' : 'border-thin'],
        borderColor: theme.colors[now ? 'primary' : pressed ? 'line-strong' : 'line'],
        transform: pressed ? [{ translateY: theme.borderWidth['border-thin'] }] : undefined,
      })}
    >
      <View
        style={{
          width: frame,
          height: frame,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: theme.radius['radius-md'],
          backgroundColor: theme.colors[done ? 'forest-surface' : 'surface-sunken'],
        }}
      >
        <Icon name={icon} size="icon-lg" color={done ? 'forest' : muted ? 'ink-muted' : 'primary-ink'} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: theme.spacing['space-2'] }}>
        {eyebrow ? (
          <Text variant="label" bold color="primary-ink">
            {eyebrow}
          </Text>
        ) : null}
        <Text
          variant={now ? 'title-lg' : 'title-md'}
          // A card's title is not a header of the screen: the card is one button.
          accessibilityRole="none"
          color={muted ? 'ink-muted' : 'ink'}
          decoration={status === 'canceled' ? 'line-through' : undefined}
        >
          {title}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing['space-2'] }}>
          {tag ? (
            <Tag>{tag}</Tag>
          ) : time ? (
            <Text variant="body" color="ink-muted">
              {time}
            </Text>
          ) : null}
          {steps ? (
            <Text variant="body" color="ink-muted">
              {steps}
            </Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing['space-2'] }}>
          <StatusBadge status={status} />
          {crystals > 0 ? (
            <CrystalChip amount={crystals} variant={pending ? 'pending' : 'balance'} />
          ) : null}
        </View>
        {children}
      </View>
    </Pressable>
  );
}
