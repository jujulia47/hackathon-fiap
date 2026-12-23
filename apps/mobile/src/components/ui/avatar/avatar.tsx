import { isAvatarColor, type AvatarColor } from '@hackathon/core';
import type { ColorName } from '@hackathon/tokens';
import { View } from 'react-native';

import { Text, type TextVariant } from '@/components/ui/text';
import { useTheme } from '@/theme/theme-provider';

/** 32, 40 and 64 (docs/design-system/components/Avatar). */
export type AvatarSize = 'sm' | 'md' | 'lg';

const SIDES = { sm: 'control-sm', md: 'icon-lg', lg: 'avatar-lg' } as const;
// Initials in the body font, bold (bundle.css, .ma-avatar).
const TEXT: Record<AvatarSize, TextVariant> = { sm: 'caption', md: 'label', lg: 'body-lg' };

/** First letter of the first and of the last word, in capitals: "Ana Luiza Souza" -> "AS" (as on the web). */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? '') : '';
  return `${first}${last}`.toLocaleUpperCase('pt-BR');
}

function colorsOf(color: string | undefined): { background: ColorName; text: ColorName } {
  if (!isAvatarColor(color)) return { background: 'surface-sunken', text: 'ink' };
  const avatar: AvatarColor = color;
  return { background: `avatar-${avatar}`, text: `on-avatar-${avatar}` };
}

export type AvatarProps = {
  /** Full name: the accessible name of the avatar. */
  name: string;
  /** profiles.avatar_color, a color of AVATAR_COLORS in the core. Unknown: neutral. */
  color?: string;
  size?: AvatarSize;
  /** Hidden from screen readers when the name is already said next to it. */
  decorative?: boolean;
};

/** Initials on the profile's palette color (avatar-* tokens). Alone, it is read as the full name. */
export function Avatar({ name, color, size = 'md', decorative = false }: AvatarProps) {
  const theme = useTheme();
  const side = theme.size[SIDES[size]];
  const { background, text } = colorsOf(color);
  const accessibility = decorative
    ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const }
    : { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: name };
  return (
    <View
      {...accessibility}
      style={{
        width: side,
        height: side,
        borderRadius: theme.radius['radius-pill'],
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors[background],
      }}
    >
      <Text variant={TEXT[size]} bold color={text} numberOfLines={1}>
        {initials(name)}
      </Text>
    </View>
  );
}
