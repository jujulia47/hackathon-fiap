import type { ColorName, TextStyleName } from '@hackathon/tokens';
import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

import { fontFamilyFor } from '@/theme/fonts';
import { useTheme } from '@/theme/theme-provider';

export type TextVariant = TextStyleName;

const TITLE_VARIANTS: ReadonlySet<TextVariant> = new Set(['title-xl', 'title-lg', 'title-md']);

export type TextProps = Omit<NativeTextProps, 'style' | 'allowFontScaling' | 'maxFontSizeMultiplier'> & {
  variant?: TextVariant;
  color?: ColorName;
  align?: 'left' | 'center' | 'right';
};

/**
 * Every text of the screens. Size = token × the app's scale; the system's font size adds on top
 * (allowFontScaling stays on, with no maxFontSizeMultiplier capping it). Titles are headers for
 * screen readers.
 */
export function Text({ variant = 'body', color = 'ink', align, ...props }: TextProps) {
  const theme = useTheme();
  const token = theme.textStyles[variant];
  return (
    <NativeText
      accessibilityRole={TITLE_VARIANTS.has(variant) ? 'header' : undefined}
      {...props}
      allowFontScaling
      style={{
        color: theme.colors[color],
        fontFamily: fontFamilyFor(token, theme.fontFamily),
        fontSize: token.fontSize * theme.fontScaleFactor,
        lineHeight: token.lineHeight * theme.fontScaleFactor,
        textAlign: align,
      }}
    />
  );
}
