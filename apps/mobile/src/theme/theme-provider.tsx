import type { DayPeriod, ResolvedPreferences } from '@hackathon/core';
import {
  borderWidth,
  colors,
  durations,
  elevation,
  fontScale,
  opacity,
  radius,
  size,
  spacing,
  textStyles,
  themedBorderWidth,
} from '@hackathon/tokens';
import { createContext, use, type ReactNode } from 'react';

import { useSystemReducedMotion } from '@/theme/use-system-reduced-motion';

const NO_MOTION: Record<keyof typeof durations, number> = {
  'duration-fast': 0,
  'duration-base': 0,
  'duration-ambient': 0,
  'duration-spinner': 0,
  'duration-shimmer': 0,
};

/**
 * The tokens of the period's ambient (colored layer, docs/design-system): the page, the cards' line,
 * the "Agora" accent and the band with its ink. Token names, read with theme.colors. In the high
 * contrast themes they hold the neutral values, so nothing here depends on the theme.
 */
function ambientOf(period: DayPeriod) {
  return {
    page: `period-${period}-page`,
    line: `period-${period}-line`,
    accent: `period-${period}-accent`,
    band: `period-${period}-band`,
    bandInk: `period-${period}-band-ink`,
  } as const;
}

export type Ambient = ReturnType<typeof ambientOf>;

function buildTheme(preferences: ResolvedPreferences, reducedMotion: boolean) {
  return {
    ...preferences,
    reducedMotion,
    colors: colors[preferences.theme],
    /** The current period's ambient: the child's screens paint the page and the cards' lines with it. */
    ambient: ambientOf(preferences.period),
    themedBorderWidth: themedBorderWidth[preferences.theme],
    elevation: elevation[preferences.theme],
    spacing,
    radius,
    size,
    borderWidth,
    opacity,
    textStyles,
    /** Zero when motion is reduced, so animations end at once. */
    durations: reducedMotion ? NO_MOTION : durations,
    /** The app's text size factor (font-scale-1 to 4); the system's own scale adds on top in Text. */
    fontScaleFactor: fontScale[preferences.fontScale],
  };
}

export type AppTheme = ReturnType<typeof buildTheme>;

const ThemeContext = createContext<AppTheme | null>(null);

type ThemeProviderProps = {
  preferences: ResolvedPreferences;
  children: ReactNode;
};

/**
 * Exposes the tokens of the effective theme and the resolved preferences. The system's
 * "reduce motion" is read here too, so a change in the settings applies at once.
 */
export function ThemeProvider({ preferences, children }: ThemeProviderProps) {
  const systemReducedMotion = useSystemReducedMotion();
  const theme = buildTheme(preferences, preferences.reducedMotion || systemReducedMotion);
  return <ThemeContext value={theme}>{children}</ThemeContext>;
}

export function useTheme(): AppTheme {
  const theme = use(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
  return theme;
}

/** True when the preference, low stimulus or the system asks for less motion. */
export function useReducedMotion(): boolean {
  return useTheme().reducedMotion;
}
