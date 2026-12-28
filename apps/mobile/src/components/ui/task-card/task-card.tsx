import type { OccurrenceStatus, TaskCategory } from '@hackathon/core';
import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { CategorySquare } from '@/components/ui/category-square';
import { StatusMark, statusMarkLabel } from '@/components/ui/status-mark';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

export type TaskCardProps = {
  category: TaskCategory;
  icon: IconName;
  title: string;
  /** "16h30". */
  time: string;
  /** Postponed (B4-5): the tag "Adiada para 16h30" takes the time's place. */
  postponedTo?: string;
  status: OccurrenceStatus;
  crystals: number;
  /** Adds " · com conferência" to the line under the title. */
  needsConfirmation?: boolean;
  /**
   * framed (default): a card of its own, surface-card with the period's line. Not framed: a row of a
   * list that already sits in one card, separated by a Divider (never a box inside a box).
   */
  framed?: boolean;
  onPress: () => void;
  accessibilityHint?: string;
  testID?: string;
};

/**
 * Tag (docs/design-system StatusBadge): dashed line border, something more about the item, never a
 * status. Example: "Adiada para 19h".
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

/** Not done and canceled: the title in ink-muted (never error), struck when canceled. */
const isMuted = (status: OccurrenceStatus) => status === 'not_done' || status === 'canceled';

/**
 * One occurrence (docs/design-system/components/TaskCard, colored layer): the category's square,
 * the title, the line "16h30 · ◆ 10 · com conferência" and the status mark at the right. The whole
 * card is one button that opens the task, read in the order it is seen. Everything wraps instead of
 * being cut: at reading level 4 the line under the title goes to two lines.
 */
export function TaskCard({
  category,
  icon,
  title,
  time,
  postponedTo,
  status,
  crystals,
  needsConfirmation = false,
  framed = true,
  onPress,
  accessibilityHint,
  testID,
}: TaskCardProps) {
  const theme = useTheme();
  const muted = isMuted(status);
  const pending = status === 'awaiting_confirmation';
  const crystalsLabel = pending ? messages.ui.crystalsPendingLabel(crystals) : messages.ui.crystals(crystals);
  const label = [
    title,
    postponedTo ?? time,
    crystals > 0 ? crystalsLabel : undefined,
    needsConfirmation ? messages.taskCard.withConfirmation : undefined,
    statusMarkLabel(status),
  ]
    .filter(Boolean)
    .join('. ');
  const separator = (
    <Text variant="body" color="ink-muted">
      ·
    </Text>
  );

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing['space-3'],
        padding: theme.spacing['space-4'],
        ...(framed
          ? {
              borderRadius: theme.radius['radius-lg'],
              backgroundColor: theme.colors['surface-card'],
              borderWidth: theme.borderWidth['border-thin'],
              borderColor: theme.colors[pressed ? 'line-strong' : theme.ambient.line],
            }
          : { backgroundColor: pressed ? theme.colors['surface-sunken'] : 'transparent' }),
        // Only when pressed: the key is left out otherwise. Fabric turns an explicit undefined into
        // null and processTransform(null) throws ("Cannot read property 'forEach' of null").
        ...(pressed && framed ? { transform: [{ translateY: theme.borderWidth['border-thin'] }] } : {}),
      })}
    >
      <CategorySquare category={category} icon={icon} />
      <View style={{ flex: 1, minWidth: 0, gap: theme.spacing['space-1'] }}>
        <Text
          variant="title-md"
          // A card's title is not a header of the screen: the card is one button.
          accessibilityRole="none"
          color={muted ? 'ink-muted' : 'ink'}
          decoration={status === 'canceled' ? 'line-through' : undefined}
        >
          {title}
        </Text>
        <View
          testID="task-card-details"
          style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: theme.spacing['space-1'] }}
        >
          {postponedTo ? (
            <Tag>{postponedTo}</Tag>
          ) : (
            <Text variant="body" color="ink-muted">
              {time}
            </Text>
          )}
          {crystals > 0 ? (
            <>
              {separator}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-1'] }}>
                <Icon name="crystal" size="icon-sm" color="gold" />
                <Text variant="body" bold color="gold-ink">
                  {String(crystals)}
                </Text>
              </View>
            </>
          ) : null}
          {needsConfirmation ? (
            <>
              {separator}
              <Text variant="body" color="ink-muted">
                {messages.taskCard.withConfirmation}
              </Text>
            </>
          ) : null}
        </View>
      </View>
      <StatusMark status={status} />
    </Pressable>
  );
}
