import { planReminders } from '@hackathon/core';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useNotificationPermission } from '@/features/reminders/hooks/use-notification-permission';
import { useMinuteClock } from '@/hooks/use-minute-clock';
import { useFocusWindow } from '@/lib/reminders/focus-state';
import { applyReminders, cancelAllReminders } from '@/lib/reminders/notifications';
import { useGetChildChoiceDaysQuery, useGetChildDayQuery } from '@/lib/store';
import { clock } from '@/lib/time/clock';
import { localDateIn } from '@/lib/time/family-time';

type ReminderSyncOptions = { childId: string; firstName: string; timeZone: string };

/**
 * Keeps the phone's reminders in step with "Meu dia" (B4-6, ADR-010). The core plans from today's
 * occurrences and now; this applies the difference. It runs when the day's data changes (Realtime,
 * a postpone, a choice, a task done or canceled: they all read the day again), when the day turns,
 * when the permission is given, when focus mode ends and when the app comes back to the foreground.
 * The applies run one after the other, never two at once.
 */
export function useReminderSync({ childId, firstName, timeZone }: ReminderSyncOptions) {
  const day = localDateIn(useMinuteClock(), timeZone);
  const occurrences = useGetChildDayQuery({ childId, day });
  const choiceDays = useGetChildChoiceDaysQuery({ childId, day });
  const { permission } = useNotificationPermission();
  const focus = useFocusWindow();
  const [foregroundCount, setForegroundCount] = useState(0);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setForegroundCount((count) => count + 1);
    });
    return () => subscription.remove();
  }, []);

  const granted = permission?.status === 'granted';
  const occurrenceData = occurrences.data;
  const choiceData = choiceDays.data;

  useEffect(() => {
    // Without the day (still loading, or an error with nothing read) the reminders stay as they are:
    // offline, the ones already scheduled are still right.
    if (!granted || !occurrenceData) return;
    // While focus mode is on, plan as usual: the handler keeps them from showing. Once it ended, the
    // window stays (until the next one), so planning again keeps the catch-up the core gave.
    const ended = focus?.endedAt ? focus : null;
    queue.current = queue.current
      .then(async () => {
        const plan = planReminders({ occurrences: occurrenceData, choiceDays: choiceData ?? [], now: clock.now(), timeZone, focus: ended });
        await applyReminders(plan, firstName);
      })
      .catch(() => {
        // The system refused one: the next change plans again.
      });
  }, [granted, occurrenceData, choiceData, focus, timeZone, firstName, foregroundCount]);

  // The phone left the child's area (disconnected): none of the child's reminders stays.
  useEffect(
    () => () => {
      queue.current = queue.current.then(cancelAllReminders).catch(() => {});
    },
    [],
  );
}
