import { useReminderSync } from '@/features/reminders/hooks/use-reminder-sync';
import { useReminderTaps } from '@/features/reminders/hooks/use-reminder-taps';

type ReminderSyncProps = { childId: string; firstName: string; timeZone: string };

/**
 * The reminders of the child's area, with nothing on the screen: their own component, so the minute
 * clock of the sync re-renders only this, never the area's Stack.
 */
export function ReminderSync(props: ReminderSyncProps) {
  useReminderSync(props);
  useReminderTaps();
  return null;
}
