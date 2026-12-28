import { moveInOrder, type ChildMode, type ChoiceDay, type OccurrenceListItem } from '@hackathon/core';
import { useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';

import { taskIconName } from '@/components/icons';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { CategorySquare } from '@/components/ui/category-square';
import { CrystalChip } from '@/components/ui/crystal-chip';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useChooseOptionMutation, useSetOrderMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const choiceText = messages.myDay.choice;
const orderText = messages.myDay.order;

/** The frame of both cards: surface-card with the period's accent, like the "Agora" card. */
function ChoiceFrame({ testID, children }: { testID: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View
      testID={testID}
      style={{
        gap: theme.spacing['space-4'],
        padding: theme.spacing['space-4'],
        borderRadius: theme.radius['radius-lg'],
        borderWidth: theme.borderWidth['border-thick'],
        borderColor: theme.colors[theme.ambient.accent],
        backgroundColor: theme.colors['surface-card'],
      }}
    >
      {children}
    </View>
  );
}

function Heading({ title, group, tone }: { title: string; group: string; tone: string }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing['space-1'] }}>
      <Text variant="label" bold color="ink-muted">
        {group}
      </Text>
      <Text variant="title-lg" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="body-lg">{tone}</Text>
    </View>
  );
}

type ChoiceCardProps = {
  choiceDay: ChoiceDay;
  /** The options, in the guardians' order. */
  options: OccurrenceListItem[];
  mode: ChildMode;
  /** While changing: the current choice, marked, and "Manter esta" to go back. */
  chosenId?: string | null;
  onKeep?: () => void;
  onChosen?: () => void;
};

/**
 * "Você escolhe" (Escolha 1 de 3): the options as large buttons (the category's square, the title,
 * the crystals). The chosen one becomes the day's task and the others leave the list; "Trocar"
 * brings this card back until the chosen one starts (choice_locked after that).
 */
export function ChoiceCard({ choiceDay, options, mode, chosenId = null, onKeep, onChosen }: ChoiceCardProps) {
  const theme = useTheme();
  const [choose] = useChooseOptionMutation();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const pick = async (occurrenceId: string) => {
    if (busy.current) return;
    busy.current = true;
    setBusyId(occurrenceId);
    setError(null);
    try {
      await choose({ choiceDayId: choiceDay.id, occurrenceId }).unwrap();
      onChosen?.();
    } catch (caught) {
      setError(errorMessage(asRepositoryError(caught)));
    } finally {
      busy.current = false;
      setBusyId(null);
    }
  };

  return (
    <ChoiceFrame testID={`choice-${choiceDay.id}`}>
      <Heading title={choiceText.title} group={choiceDay.group.title} tone={choiceText.tone[mode]} />
      <View style={{ gap: theme.spacing['space-3'] }}>
        {options.map((option) => {
          const selected = option.id === chosenId;
          const loading = busyId === option.id;
          return (
            <Pressable
              key={option.id}
              testID={`choice-option-${option.id}`}
              accessibilityRole="button"
              accessibilityLabel={choiceText.optionLabel(option.task.title, messages.ui.crystals(option.crystals))}
              accessibilityHint={choiceText.optionHint}
              accessibilityState={{ selected, busy: loading, disabled: busyId !== null }}
              disabled={busyId !== null}
              onPress={() => void pick(option.id)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: theme.spacing['space-3'],
                minHeight: theme.size['tap-target-lg'],
                padding: theme.spacing['space-3'],
                borderRadius: theme.radius['radius-md'],
                borderWidth: theme.borderWidth[selected ? 'border-thick' : 'border-thin'],
                borderColor: theme.colors[selected ? 'primary' : 'line-strong'],
                backgroundColor: theme.colors[pressed ? 'surface-sunken' : 'surface-card'],
                // Pressed: moves down one thin border width, as Button does.
                transform: [{ translateY: pressed ? theme.borderWidth['border-thin'] : 0 }],
              })}
            >
              <CategorySquare category={option.task.category} icon={taskIconName(option.task)} size="lg" />
              <View style={{ flex: 1, minWidth: 0, gap: theme.spacing['space-1'] }}>
                <Text variant="title-md">{option.task.title}</Text>
                {selected || loading ? (
                  <Text variant="label" color="ink-muted">
                    {loading ? choiceText.choosing : choiceText.chosen}
                  </Text>
                ) : null}
              </View>
              {option.crystals > 0 ? <CrystalChip amount={option.crystals} /> : null}
            </Pressable>
          );
        })}
      </View>
      {error ? <AlertBanner tone="error" message={error} /> : null}
      {onKeep ? (
        <Button variant="ghost" onPress={onKeep} disabled={busyId !== null}>
          {choiceText.keep}
        </Button>
      ) : null}
    </ChoiceFrame>
  );
}

/** Under a chosen task: which group it came from, and "Trocar" while it was not started. */
export function ChosenNote({ group, canChange, onChange }: { group: string; canChange: boolean; onChange: () => void }) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: theme.spacing['space-2'],
        paddingHorizontal: theme.spacing['space-4'],
        paddingBottom: theme.spacing['space-3'],
      }}
    >
      <Text variant="label" color="ink-muted">
        {choiceText.chosenFrom(group)}
      </Text>
      {canChange ? (
        <Button variant="secondary" onPress={onChange} accessibilityHint={choiceText.changeHint}>
          {choiceText.change}
        </Button>
      ) : null}
    </View>
  );
}

type OrderCardProps = {
  choiceDay: ChoiceDay;
  /** The group's occurrences, in the current order (the child's, else the guardians'). */
  items: OccurrenceListItem[];
  mode: ChildMode;
};

/**
 * "Escolha a ordem": every task of the group is done; the child only decides the order, with
 * "Subir" and "Descer" (no dragging needed) and "Pronto". Open until the child orders them once;
 * after that, "Mudar a ordem" opens it again.
 */
export function OrderCard({ choiceDay, items, mode }: OrderCardProps) {
  const theme = useTheme();
  const [save, { isLoading }] = useSetOrderMutation();
  const [editing, setEditing] = useState(choiceDay.childOrder === null);
  const [ids, setIds] = useState(() => items.map((item) => item.id));
  const [error, setError] = useState<string | null>(null);
  const byId = new Map(items.map((item) => [item.id, item]));
  const ordered = ids.map((id) => byId.get(id)).filter((item): item is OccurrenceListItem => item !== undefined);
  const count = ordered.length;

  const move = (index: number, delta: -1 | 1) => {
    const next = moveInOrder(ids, index, delta);
    setIds(next);
    const title = byId.get(ids[index]!)?.task.title ?? '';
    AccessibilityInfo.announceForAccessibility(orderText.moved(title, index + delta + 1, count));
  };

  const confirm = async () => {
    setError(null);
    try {
      await save({ choiceDayId: choiceDay.id, occurrenceIds: ids }).unwrap();
      setEditing(false);
      AccessibilityInfo.announceForAccessibility(orderText.saved(choiceDay.group.title));
    } catch (caught) {
      setError(errorMessage(asRepositoryError(caught)));
    }
  };

  if (!editing) {
    return (
      <View
        testID={`order-${choiceDay.id}`}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: theme.spacing['space-2'] }}
      >
        <Text variant="body" color="ink-muted">
          {orderText.saved(choiceDay.group.title)}
        </Text>
        <Button variant="secondary" icon="list" onPress={() => setEditing(true)}>
          {orderText.edit}
        </Button>
      </View>
    );
  }

  return (
    <ChoiceFrame testID={`order-${choiceDay.id}`}>
      <Heading title={orderText.title} group={choiceDay.group.title} tone={orderText.tone[mode]} />
      <View accessibilityRole="list" style={{ gap: theme.spacing['space-2'] }}>
        {ordered.map((item, index) => (
          <View
            key={item.id}
            testID={`order-item-${item.id}`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing['space-3'],
              padding: theme.spacing['space-2'],
              borderRadius: theme.radius['radius-md'],
              borderWidth: theme.borderWidth['border-thin'],
              borderColor: theme.colors.line,
            }}
          >
            <CategorySquare category={item.task.category} icon={taskIconName(item.task)} />
            <View style={{ flex: 1, minWidth: 0 }} accessible accessibilityLabel={`${orderText.position(index + 1, count)}: ${item.task.title}`}>
              <Text variant="label" color="ink-muted">
                {orderText.position(index + 1, count)}
              </Text>
              <Text variant="body" bold>
                {item.task.title}
              </Text>
            </View>
            <IconButton icon="arrow-up" accessibilityLabel={orderText.up(item.task.title)} disabled={index === 0 || isLoading} onPress={() => move(index, -1)} />
            <IconButton
              icon="arrow-down"
              accessibilityLabel={orderText.down(item.task.title)}
              disabled={index === count - 1 || isLoading}
              onPress={() => move(index, 1)}
            />
          </View>
        ))}
      </View>
      {error ? <AlertBanner tone="error" message={error} /> : null}
      <Button size="lg" block onPress={() => void confirm()} loading={isLoading} loadingText={orderText.saving}>
        {orderText.done}
      </Button>
    </ChoiceFrame>
  );
}
