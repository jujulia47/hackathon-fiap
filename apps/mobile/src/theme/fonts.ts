// The font files the app loads, and the family name of each style. On Android fontWeight does not pick
// the file of a custom font, so each weight has its own family name and the styles never set fontWeight.
import { AtkinsonHyperlegible_400Regular } from '@expo-google-fonts/atkinson-hyperlegible/400Regular';
import { AtkinsonHyperlegible_700Bold } from '@expo-google-fonts/atkinson-hyperlegible/700Bold';
import { Fraunces_500Medium } from '@expo-google-fonts/fraunces/500Medium';
import type { FontFamilyChoice } from '@hackathon/core';
import type { textStyles } from '@hackathon/tokens';

const OPEN_DYSLEXIC_REGULAR = 'OpenDyslexic-Regular';
const OPEN_DYSLEXIC_BOLD = 'OpenDyslexic-Bold';

/** Passed to useFonts: each key becomes a fontFamily. */
export const FONT_ASSETS = {
  Fraunces_500Medium,
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_700Bold,
  // OpenDyslexic is not on Google Fonts: the files (OFL-1.1) live in assets/fonts/opendyslexic.
  [OPEN_DYSLEXIC_REGULAR]: require('@/assets/fonts/opendyslexic/OpenDyslexic-Regular.otf'),
  [OPEN_DYSLEXIC_BOLD]: require('@/assets/fonts/opendyslexic/OpenDyslexic-Bold.otf'),
};

type TextStyleToken = (typeof textStyles)[keyof typeof textStyles];

/**
 * The loaded family for a text style. Standard: Fraunces in titles (display) and Atkinson Hyperlegible
 * in text (body). Dyslexia: OpenDyslexic in both, as the web does with data-font="dyslexia".
 */
export function fontFamilyFor(style: Pick<TextStyleToken, 'family' | 'fontWeight'>, choice: FontFamilyChoice): string {
  const bold = Number(style.fontWeight) >= 600;
  if (choice === 'dyslexia') return bold ? OPEN_DYSLEXIC_BOLD : OPEN_DYSLEXIC_REGULAR;
  if (style.family === 'display') return 'Fraunces_500Medium';
  return bold ? 'AtkinsonHyperlegible_700Bold' : 'AtkinsonHyperlegible_400Regular';
}
