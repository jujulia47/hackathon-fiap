// Accessibility and display preferences: what is saved per person, and what the screens use after
// mixing it with the system settings and the time of day in the family's time zone.
import type { ChildMode } from '../tasks/occurrence-status';

/** Text size levels; the tokens map each level to a factor (font-scale-1 to 4). */
export const FONT_SCALE_LEVELS = [1, 2, 3, 4] as const;
export type FontScaleLevel = (typeof FONT_SCALE_LEVELS)[number];

/** Fixed themes, one per theme of the tokens. */
export const THEMES = ['light', 'dark', 'contrast-light', 'contrast-dark'] as const;
export type Theme = (typeof THEMES)[number];

/** What the person picks: a fixed theme, or auto (follows the period of the day). */
export const THEME_PREFERENCES = ['auto', ...THEMES] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const DAY_PERIODS = ['morning', 'afternoon', 'evening', 'night'] as const;
export type DayPeriod = (typeof DAY_PERIODS)[number];

/** standard: Fraunces in titles and Atkinson Hyperlegible in text; dyslexia: OpenDyslexic in both. */
export type FontFamilyChoice = 'standard' | 'dyslexia';

export interface SavedPreferences {
  fontScale: FontScaleLevel;
  theme: ThemePreference;
  dyslexiaFont: boolean;
  simpleMode: boolean;
  lowStimulus: boolean;
  /** null follows the system setting. */
  reducedMotion: boolean | null;
  sounds: boolean;
  readAloud: boolean;
}

/** Whose preferences: a child (child or teen mode) or a guardian, in their own account. */
export type PreferenceProfile = ChildMode | 'guardian';

/** The preferences of someone who never changed them. Reading aloud starts on only in the child mode. */
export function defaultPreferences(mode: PreferenceProfile): SavedPreferences {
  return {
    fontScale: 2,
    theme: 'auto',
    dyslexiaFont: false,
    simpleMode: false,
    lowStimulus: false,
    reducedMotion: null,
    sounds: true,
    readAloud: mode === 'child',
  };
}

/** First hour (0-23, local) of each period; night wraps past midnight until 5h. */
const PERIOD_STARTS: readonly (readonly [number, DayPeriod])[] = [
  [19, 'night'],
  [17, 'evening'],
  [12, 'afternoon'],
  [5, 'morning'],
];

function hourIn(now: Date, timeZone: string): number {
  const hour = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' })
    .formatToParts(now)
    .find((part) => part.type === 'hour')?.value;
  return Number(hour);
}

/** Period of the day in the family's time zone: morning 5h-12h, afternoon 12h-17h, evening 17h-19h, night 19h-5h. */
export function dayPeriod(now: Date, timeZone: string): DayPeriod {
  const hour = hourIn(now, timeZone);
  return PERIOD_STARTS.find(([start]) => hour >= start)?.[1] ?? 'night';
}

export interface PreferenceContext {
  systemReducedMotion: boolean;
  now: Date;
  /** The family's time zone (IANA), never the device's. */
  timeZone: string;
  mode: PreferenceProfile;
}

export interface ResolvedPreferences {
  /** The theme the screens paint. */
  theme: Theme;
  /** auto when the theme follows the period of the day. */
  themeSource: 'auto' | 'fixed';
  /** Always computed, even with a fixed theme. */
  period: DayPeriod;
  /** The period whose tone colors the background, or null when there is none (high contrast). */
  periodTint: DayPeriod | null;
  fontScale: FontScaleLevel;
  fontFamily: FontFamilyChoice;
  reducedMotion: boolean;
  sounds: boolean;
  readAloud: boolean;
  simpleMode: boolean;
  lowStimulus: boolean;
  /** Level 4: cards in one column and labels wrapping, never cut. */
  singleColumn: boolean;
  /** Settings the person cannot change: low stimulus, set by the guardians, holds sounds off and motion reduced. */
  locked: { sounds: boolean; reducedMotion: boolean };
}

function isHighContrast(theme: Theme): boolean {
  return theme === 'contrast-light' || theme === 'contrast-dark';
}

/**
 * What the screens use. Rules: auto is light in the morning, afternoon and evening and dark at night;
 * a fixed theme turns auto off; high contrast has no period tone; motion is reduced when the
 * preference, low stimulus or the system asks for it; low stimulus mutes the sounds (never the
 * reading aloud) and locks both settings; guardians have no simple mode and no low stimulus, which
 * support the child.
 */
export function resolvePreferences(saved: SavedPreferences, context: PreferenceContext): ResolvedPreferences {
  const period = dayPeriod(context.now, context.timeZone);
  const supportsChild = context.mode !== 'guardian';
  const lowStimulus = supportsChild && saved.lowStimulus;
  const theme: Theme = saved.theme === 'auto' ? (period === 'night' ? 'dark' : 'light') : saved.theme;
  return {
    theme,
    themeSource: saved.theme === 'auto' ? 'auto' : 'fixed',
    period,
    periodTint: isHighContrast(theme) ? null : period,
    fontScale: saved.fontScale,
    fontFamily: saved.dyslexiaFont ? 'dyslexia' : 'standard',
    reducedMotion: saved.reducedMotion === true || lowStimulus || context.systemReducedMotion,
    sounds: saved.sounds && !lowStimulus,
    readAloud: saved.readAloud,
    simpleMode: supportsChild && saved.simpleMode,
    lowStimulus,
    singleColumn: saved.fontScale === 4,
    locked: { sounds: lowStimulus, reducedMotion: lowStimulus },
  };
}
