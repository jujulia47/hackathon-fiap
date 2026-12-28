import {
  childPostponeState,
  customPostponeBounds,
  instantAt,
  localDateTimeIn,
  POSTPONE_STEP_MINUTES,
  postponeSuggestions,
  type ChildMode,
  type LocalDate,
  type LocalTime,
  type Occurrence,
} from '@hackathon/core';
import { useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';

import { Icon } from '@/components/icons';
import { AlertBanner } from '@/components/ui/alert-banner';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { useMinuteClock } from '@/hooks/use-minute-clock';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, usePostponeOccurrenceMutation } from '@/lib/store';
import { formatHour } from '@/lib/time/family-time';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.postpone;

const minutesOf = (time: LocalTime) => time.hour * 60 + time.minute;
const timeOf = (minutes: number): LocalTime => ({ hour: Math.floor(minutes / 60), minute: minutes % 60 });

type PostponeActionProps = {
  occurrence: Pick<Occurrence, 'id' | 'status' | 'childPostponeCount'>;
  mode: ChildMode;
  timeZone: string;
};

/**
 * "Adiar" (B4-5), on the "Agora" card and in the task, for a task to do or paused: opens the sheet
 * with the suggested times and "Outro horário". Once the day's limit was used (child 1, teen 2), the
 * button gives way to a gentle sentence. Started, done or in review: nothing.
 */
export function PostponeAction({ occurrence, mode, timeZone }: PostponeActionProps) {
  const [open, setOpen] = useState(false);
  const state = childPostponeState(occurrence, mode);
  if (state.kind === 'not_postponable') return null;
  if (state.kind === 'limit_reached') {
    return (
      <Text testID="postpone-limit" variant="body" color="ink-muted">
        {text.limitReached[mode]}
      </Text>
    );
  }
  return (
    <>
      <Button variant="secondary" block icon="postpone" onPress={() => setOpen(true)} accessibilityHint={text.actionHint}>
        {text.action}
      </Button>
      {open ? <PostponeSheet occurrenceId={occurrence.id} timeZone={timeZone} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

type PostponeSheetProps = { occurrenceId: string; timeZone: string; onClose: () => void };

/** The sheet: the suggestions (computed in the core) or the hour and minutes of "Outro horário". */
function PostponeSheet({ occurrenceId, timeZone, onClose }: PostponeSheetProps) {
  const theme = useTheme();
  const now = useMinuteClock();
  const [postpone, { isLoading }] = usePostponeOccurrenceMutation();
  const [error, setError] = useState<string | null>(null);
  const [custom, setCustom] = useState<number | null>(null);
  const busy = useRef(false);

  const suggestions = postponeSuggestions(now, timeZone);
  const bounds = customPostponeBounds(now, timeZone);
  const today = localDateTimeIn(now, timeZone).date;
  const hourOf = (at: string) => formatHour(new Date(at), timeZone);

  const send = async (at: string) => {
    // A second tap while the first runs sends nothing (the database would take it as the same one).
    if (busy.current) return;
    busy.current = true;
    setError(null);
    try {
      await postpone({ occurrenceId, newTime: at }).unwrap();
      AccessibilityInfo.announceForAccessibility(text.done(hourOf(at)));
      onClose();
    } catch (caught) {
      setError(errorMessage(asRepositoryError(caught)));
    } finally {
      busy.current = false;
    }
  };

  const content = () => {
    if (!bounds) return <Text variant="body-lg">{text.noTimeLeft}</Text>;
    if (custom !== null) {
      const at = instantAt(today, timeOf(custom), timeZone).toISOString();
      return (
        <>
          <TimePicker value={custom} earliest={minutesOf(bounds.earliest)} latest={minutesOf(bounds.latest)} timeZone={timeZone} today={today} onChange={setCustom} />
          <Button size="lg" block onPress={() => void send(at)} loading={isLoading} loadingText={text.busy}>
            {text.confirm(hourOf(at))}
          </Button>
          <Button variant="secondary" block onPress={() => setCustom(null)} disabled={isLoading}>
            {text.backToSuggestions}
          </Button>
        </>
      );
    }
    return (
      <View style={{ gap: theme.spacing['space-3'] }}>
        {suggestions.map((suggestion) => {
          const label = text.option(text.suggestions[suggestion.kind], hourOf(suggestion.at));
          return (
            <Pressable
              key={suggestion.kind}
              testID={`postpone-${suggestion.kind}`}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ disabled: isLoading, busy: isLoading }}
              disabled={isLoading}
              onPress={() => void send(suggestion.at)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: theme.spacing['space-3'],
                minHeight: theme.size['tap-target-lg'],
                paddingHorizontal: theme.spacing['space-4'],
                borderRadius: theme.radius['radius-md'],
                borderWidth: theme.borderWidth['border-thin'],
                borderColor: theme.colors['line-strong'],
                backgroundColor: theme.colors[pressed ? 'surface-sunken' : 'surface-card'],
                transform: [{ translateY: pressed ? theme.borderWidth['border-thin'] : 0 }],
              })}
            >
              <Icon name="clock" size="icon-md" color="ink-muted" />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="body-lg">{text.suggestions[suggestion.kind]}</Text>
              </View>
              <Text variant="body-lg" bold>
                {hourOf(suggestion.at)}
              </Text>
            </Pressable>
          );
        })}
        <Button
          variant="secondary"
          block
          icon="pencil"
          onPress={() => setCustom(suggestions[0] ? minutesOf(suggestions[0].local) : minutesOf(bounds.earliest))}
          disabled={isLoading}
          accessibilityHint={text.otherHint}
        >
          {text.other}
        </Button>
      </View>
    );
  };

  return (
    <BottomSheet visible testID="postpone-sheet" title={text.title} onClose={onClose}>
      {content()}
      {error ? <AlertBanner tone="error" message={error} focusOnMount /> : null}
    </BottomSheet>
  );
}

type TimePickerProps = {
  /** Minutes since midnight. */
  value: number;
  earliest: number;
  latest: number;
  timeZone: string;
  today: LocalDate;
  onChange: (minutes: number) => void;
};

/**
 * "Outro horário": the hour and the minutes, each with "mais cedo" and "mais tarde" buttons (no
 * wheel to spin), within today: from the next 5 minutes to 23h55. The time itself is adjustable for
 * TalkBack (swipe up or down moves 5 minutes) and says "Novo horário, 16h30".
 */
function TimePicker({ value, earliest, latest, timeZone, today, onChange }: TimePickerProps) {
  const theme = useTheme();
  const clamp = (minutes: number) => Math.min(latest, Math.max(earliest, minutes));
  const shown = formatHour(instantAt(today as LocalDate, timeOf(value), timeZone), timeZone);
  const move = (delta: number) => {
    const next = clamp(value + delta);
    onChange(next);
    AccessibilityInfo.announceForAccessibility(formatHour(instantAt(today as LocalDate, timeOf(next), timeZone), timeZone));
  };
  const row = (label: string, step: number, earlier: string, later: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing['space-3'] }}>
      <Text variant="body-lg">{label}</Text>
      <View style={{ flexDirection: 'row', gap: theme.spacing['space-2'] }}>
        <IconButton icon="minus" accessibilityLabel={earlier} disabled={value - step < earliest} onPress={() => move(-step)} />
        <IconButton icon="plus" accessibilityLabel={later} disabled={value + step > latest} onPress={() => move(step)} />
      </View>
    </View>
  );

  return (
    <View testID="postpone-picker" style={{ gap: theme.spacing['space-3'] }}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={text.picker}
        accessibilityValue={{ text: shown }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => move(event.nativeEvent.actionName === 'increment' ? POSTPONE_STEP_MINUTES : -POSTPONE_STEP_MINUTES)}
        style={{ alignItems: 'center', paddingVertical: theme.spacing['space-2'] }}
      >
        <Text variant="title-xl">{shown}</Text>
      </View>
      {row(text.hour, 60, text.earlier.hour, text.later.hour)}
      {row(text.minutes, POSTPONE_STEP_MINUTES, text.earlier.minutes, text.later.minutes)}
    </View>
  );
}
