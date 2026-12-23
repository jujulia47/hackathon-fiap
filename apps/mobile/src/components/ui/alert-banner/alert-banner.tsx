import type { ColorName } from '@hackathon/tokens';
import { useEffect, useRef, type ComponentRef } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

export const ALERT_TONES = ['info', 'help', 'pending', 'success', 'error'] as const;
export type AlertTone = (typeof ALERT_TONES)[number];

type ToneStyle = { background: ColorName; border: ColorName; icon: IconName; iconColor: ColorName; text: ColorName };

// docs/design-system/components/AlertBanner and bundle.css (.ma-alert--*).
export const ALERT_STYLES: Record<AlertTone, ToneStyle> = {
  info: { background: 'surface-card', border: 'line', icon: 'info', iconColor: 'ink', text: 'ink' },
  help: { background: 'dusk-surface', border: 'dusk', icon: 'hand', iconColor: 'dusk-ink', text: 'dusk-ink' },
  pending: { background: 'gold-surface', border: 'gold', icon: 'clock', iconColor: 'gold-ink', text: 'ink' },
  success: { background: 'forest-surface', border: 'forest', icon: 'check', iconColor: 'forest', text: 'ink' },
  error: { background: 'error-surface', border: 'error', icon: 'alert', iconColor: 'error', text: 'ink' },
};

export type AlertBannerProps = {
  tone?: AlertTone;
  /** What happened and what to do. */
  message: string;
  title?: string;
  action?: { label: string; onPress: () => void };
  /** Shows a close button. The banner never leaves on its own: it stays until the problem is solved or the person closes it. */
  onDismiss?: () => void;
  /**
   * Moves the screen reader's focus to the message when the banner appears: for the answer to an
   * action the person just took (a wrong code), so they hear it and continue from there. Give the
   * banner a new key to move the focus again for the same message.
   */
  focusOnMount?: boolean;
};

/**
 * Notice fixed on the screen. Announced politely when it appears; an error interrupts (assertive)
 * and has the alert role. accessibilityLiveRegion only works on Android, so iOS gets an announcement.
 */
export function AlertBanner({ tone = 'info', message, title, action, onDismiss, focusOnMount = false }: AlertBannerProps) {
  const theme = useTheme();
  const style = ALERT_STYLES[tone];
  const error = tone === 'error';
  // The kind of notice goes first, for whoever does not see the color or the icon.
  const spoken = [messages.ui.noticeKinds[tone], title, message].filter(Boolean).join(' ');

  const messageRef = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    if (focusOnMount && messageRef.current) AccessibilityInfo.sendAccessibilityEvent(messageRef.current, 'focus');
  }, [focusOnMount]);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    AccessibilityInfo.announceForAccessibilityWithOptions(spoken, { queue: !error });
  }, [spoken, error]);

  return (
    <View
      accessibilityLiveRegion={error ? 'assertive' : 'polite'}
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: theme.spacing['space-3'],
        padding: theme.spacing['space-4'],
        borderRadius: theme.radius['radius-md'],
        borderWidth: theme.borderWidth['border-thin'],
        borderColor: theme.colors[style.border],
        backgroundColor: theme.colors[style.background],
      }}
    >
      <Icon name={style.icon} size="icon-md" color={style.iconColor} />
      <View style={{ flex: 1, gap: theme.spacing['space-2'] }}>
        <View ref={messageRef} accessible accessibilityRole={error ? 'alert' : 'text'} accessibilityLabel={spoken}>
          {title ? (
            <Text variant="body" bold color={style.text}>
              {title}
            </Text>
          ) : null}
          <Text variant="body" color={style.text}>
            {message}
          </Text>
        </View>
        {action ? (
          <Button variant="secondary" onPress={action.onPress}>
            {action.label}
          </Button>
        ) : null}
      </View>
      {onDismiss ? (
        <IconButton icon="close" variant="ghost" accessibilityLabel={messages.ui.close} onPress={onDismiss} />
      ) : null}
    </View>
  );
}
