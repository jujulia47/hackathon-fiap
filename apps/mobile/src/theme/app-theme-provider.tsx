import { defaultPreferences, resolvePreferences, type PreferenceProfile, type SavedPreferences } from '@hackathon/core';
import { useEffect, useState, type ReactNode } from 'react';

import { ThemeProvider } from '@/theme/theme-provider';

/** How often the period of the day (and so the auto theme) is checked. */
const PERIOD_CHECK_MS = 60_000;

function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

type AppThemeProviderProps = {
  /** The person's saved preferences. Until they come from the database (block 6), the defaults. */
  saved?: SavedPreferences;
  /** The family's time zone; before anyone signs in there is no family, so the device's. */
  timeZone?: string;
  /** Decides the defaults (reading aloud starts on for children). */
  mode?: PreferenceProfile;
  children: ReactNode;
};

/** Entry point of the preferences: resolves the saved ones with the clock and hands them to the theme. */
export function AppThemeProvider({ saved, timeZone, mode = 'child', children }: AppThemeProviderProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), PERIOD_CHECK_MS);
    return () => clearInterval(timer);
  }, []);

  const preferences = resolvePreferences(saved ?? defaultPreferences(mode), {
    // The ThemeProvider adds the live system setting, so it is not read twice.
    systemReducedMotion: false,
    now,
    timeZone: timeZone ?? deviceTimeZone(),
    mode,
  });

  return <ThemeProvider preferences={preferences}>{children}</ThemeProvider>;
}
