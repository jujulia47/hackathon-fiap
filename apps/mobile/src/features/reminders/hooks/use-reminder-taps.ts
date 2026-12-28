import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';

import { pathOf } from '@/lib/reminders/notifications';

/**
 * A tapped reminder opens its screen (the task, or "Meu dia" for a choice): while the app runs, and
 * when the tap is what opened it (the last response, read once and then cleared).
 */
export function useReminderTaps() {
  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      const path = pathOf(response);
      if (!path) return;
      Notifications.clearLastNotificationResponse();
      // "Meu dia" is already under every screen of the area: back to it, not a second copy.
      if (path === '/home') router.navigate('/home');
      else router.push(path as Href);
    };
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);
}
