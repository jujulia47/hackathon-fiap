import type { ColorName } from '@hackathon/tokens';
import { View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/theme/theme-provider';

/**
 * Surface and ink pairs of the Design System (StatusBadge and AlertBanner). error is for system and
 * form errors only, never for a task not done.
 */
export const BADGE_TONES = ['neutral', 'muted', 'active', 'pending', 'help', 'success', 'outline', 'error'] as const;
export type BadgeTone = (typeof BADGE_TONES)[number];

type ToneColors = { background: ColorName | null; text: ColorName; border?: ColorName };

export const BADGE_COLORS: Record<BadgeTone, ToneColors> = {
  neutral: { background: 'surface-sunken', text: 'ink' },
  muted: { background: 'surface-sunken', text: 'ink-muted' },
  active: { background: 'surface-card', text: 'primary-ink', border: 'primary' },
  pending: { background: 'gold-surface', text: 'gold-ink' },
  help: { background: 'dusk-surface', text: 'dusk-ink' },
  success: { background: 'forest-surface', text: 'forest' },
  outline: { background: null, text: 'ink-muted', border: 'line' },
  error: { background: 'error-surface', text: 'error' },
};

export type BadgeProps = {
  tone?: BadgeTone;
  /** Required: a badge is icon + text, never color alone. */
  icon: IconName;
  children: string;
};

/** Small pill with an icon and a short text, for a state or a category. */
export function Badge({ tone = 'neutral', icon, children }: BadgeProps) {
  const theme = useTheme();
  const colors = BADGE_COLORS[tone];
  return (
    <View
      style={{
        flexDirection: 'row',
        alignSelf: 'flex-start',
        alignItems: 'center',
        gap: theme.spacing['space-1'],
        paddingVertical: theme.spacing['space-1'],
        paddingHorizontal: theme.spacing['space-2'],
        borderRadius: theme.radius['radius-pill'],
        backgroundColor: colors.background ? theme.colors[colors.background] : 'transparent',
        // Tone border when the tone has one; otherwise the surface edge, which is 1px in the high
        // contrast themes (where the surfaces match the page) and 0 in the others.
        borderWidth: colors.border ? theme.borderWidth['border-thin'] : theme.themedBorderWidth['surface-edge'],
        borderColor: theme.colors[colors.border ?? 'line'],
      }}
    >
      <Icon name={icon} size="icon-sm" color={colors.text} />
      <Text variant="caption" bold color={colors.text}>
        {children}
      </Text>
    </View>
  );
}
