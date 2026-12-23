import type { ColorName, TextStyleName } from '@hackathon/tokens';
import { Text as NativeText, type TextProps as NativeTextProps, type TextStyle } from 'react-native';

import { fontFamilyFor } from '@/theme/fonts';
import { useTheme } from '@/theme/theme-provider';

export type TextVariant = TextStyleName;

const TITLE_VARIANTS: ReadonlySet<TextVariant> = new Set(['title-xl', 'title-lg', 'title-md']);

type TextStyleOptions = {
  /** Bold cut of the variant's family (caption and body styles of the Design System use it). */
  bold?: boolean;
};

/**
 * Font, size and line height of a text style, with the app's scale and font family applied. Text uses
 * it; so do text inputs, which are not Text but must scale and change font the same way.
 */
export function useTextStyle(variant: TextVariant, { bold = false }: TextStyleOptions = {}): TextStyle {
  const theme = useTheme();
  const token = theme.textStyles[variant];
  return {
    fontFamily: fontFamilyFor({ family: token.family, fontWeight: bold ? '700' : token.fontWeight }, theme.fontFamily),
    fontSize: token.fontSize * theme.fontScaleFactor,
    lineHeight: token.lineHeight * theme.fontScaleFactor,
  };
}

export type TextProps = Omit<NativeTextProps, 'style' | 'allowFontScaling' | 'maxFontSizeMultiplier'> &
  TextStyleOptions & {
    variant?: TextVariant;
    color?: ColorName;
    align?: 'left' | 'center' | 'right';
    decoration?: 'underline' | 'line-through';
  };

/**
 * Every text of the screens. Size = token × the app's scale; the system's font size adds on top
 * (allowFontScaling stays on, with no maxFontSizeMultiplier capping it). Titles are headers for
 * screen readers.
 */
export function Text({ variant = 'body', color = 'ink', align, bold, decoration, ...props }: TextProps) {
  const theme = useTheme();
  const textStyle = useTextStyle(variant, { bold });
  return (
    <NativeText
      accessibilityRole={TITLE_VARIANTS.has(variant) ? 'header' : undefined}
      {...props}
      allowFontScaling
      style={{
        ...textStyle,
        color: theme.colors[color],
        textAlign: align,
        textDecorationLine: decoration,
      }}
    />
  );
}
