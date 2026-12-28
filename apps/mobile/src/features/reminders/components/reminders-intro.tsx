import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { Icon } from '@/components/icons';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useNotificationPermission } from '@/features/reminders/hooks/use-notification-permission';
import { dismissIntro, introDismissed } from '@/features/reminders/lib/intro-storage';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.reminders;

type RemindersIntroProps = {
  /** "Meu dia" has a task with a time still ahead today: the moment to ask, never before. */
  hasTimedTask: boolean;
};

/**
 * The reminders' permission (B4-6), asked at the right moment: the first time "Meu dia" has a task
 * with a time ahead, a short sheet says why before the system's dialog. "Agora não" is kept on the
 * phone and nothing breaks; a small row then offers to turn them on (or, once the system no longer
 * asks, opens the phone's settings). With the permission, nothing shows.
 */
export function RemindersIntro({ hasTimedTask }: RemindersIntroProps) {
  const theme = useTheme();
  const { permission, ask } = useNotificationPermission();
  const [dismissed, setDismissed] = useState<boolean | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let active = true;
    void introDismissed().then((value) => {
      if (active) setDismissed(value);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!hasTimedTask || !permission || dismissed === null || permission.status === 'granted') return null;

  const allow = async () => {
    setAsking(true);
    try {
      await ask();
    } finally {
      setAsking(false);
    }
  };
  const later = () => {
    setDismissed(true);
    void dismissIntro();
  };

  if (permission.status === 'undetermined' && permission.canAskAgain && !dismissed) {
    return (
      <BottomSheet visible testID="reminders-intro" title={text.intro.title} onClose={later} closeLabel={text.intro.later}>
        <Text variant="body-lg">{text.intro.body}</Text>
        <Button variant="primary" size="lg" block icon="bell" onPress={() => void allow()} loading={asking} loadingText={text.activating}>
          {text.intro.allow}
        </Button>
      </BottomSheet>
    );
  }

  // Off: a gentle row, with a way to turn them on.
  const canAsk = permission.canAskAgain;
  return (
    <View testID="reminders-off" style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-3'] }}>
      <Icon name="bell" size="icon-md" color="ink-muted" />
      <View style={{ flex: 1, minWidth: 0, gap: theme.spacing['space-2'], alignItems: 'flex-start' }}>
        <Text variant="body" color="ink-muted">
          {canAsk ? text.off.notAsked : text.off.denied}
        </Text>
        {canAsk ? (
          <Button variant="ghost" onPress={() => void allow()} loading={asking} loadingText={text.activating}>
            {text.off.allow}
          </Button>
        ) : (
          <Button variant="ghost" onPress={() => void Linking.openSettings()}>
            {text.off.openSettings}
          </Button>
        )}
      </View>
    </View>
  );
}
