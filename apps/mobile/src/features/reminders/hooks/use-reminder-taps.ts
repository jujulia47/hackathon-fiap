import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';

import { pathOf } from '@/lib/reminders/notifications';

/**
 * A tapped reminder opens its screen (the task, or "Meu dia" for a choice): while the app runs, and
 * when the tap is what opened it (the last response, read once and then cleared). Always on top of
 * "Meu dia" alone.
 */
export function useReminderTaps() {
  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      const path = pathOf(response);
      if (!path) return;
      Notifications.clearLastNotificationResponse();
      // The tap replaces the stack instead of piling on it: down to "Meu dia" (already under every
      // screen of the area: no second copy), then the task over it. Back from the task is "Meu dia",
      // never what was open before (the parents' area, which the provider closes as it leaves, B5-0b).
      if (router.canDismiss()) router.dismissTo('/home');
      else router.navigate('/home');
      if (path !== '/home') router.push(path as Href);
    };
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);
}
