import { defaultPreferences, resolvePreferences, type PreferenceProfile, type SavedPreferences } from '@hackathon/core';
import { useEffect, useState, type ReactNode } from 'react';

import { clock } from '@/lib/time/clock';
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
  /** A fixed instant to resolve with, instead of the clock (tests and the catalog pass it explicitly). */
  now?: Date;
  children: ReactNode;
};

/** Entry point of the preferences: resolves the saved ones with the clock and hands them to the theme. */
export function AppThemeProvider({ saved, timeZone, mode = 'child', now: fixedNow, children }: AppThemeProviderProps) {
  const [clockNow, setClockNow] = useState(() => clock.now());
  const hasFixedNow = fixedNow !== undefined;

  useEffect(() => {
    if (hasFixedNow) return;
    const timer = setInterval(() => setClockNow(clock.now()), PERIOD_CHECK_MS);
    // The development clock can jump to another period: follow it at once.
    const unsubscribe = clock.subscribe(() => setClockNow(clock.now()));
    return () => {
      clearInterval(timer);
      unsubscribe();
    };
  }, [hasFixedNow]);

  const now = fixedNow ?? clockNow;

  const preferences = resolvePreferences(saved ?? defaultPreferences(mode), {
    // The ThemeProvider adds the live system setting, so it is not read twice.
    systemReducedMotion: false,
    now,
    timeZone: timeZone ?? deviceTimeZone(),
    mode,
  });

  return <ThemeProvider preferences={preferences}>{children}</ThemeProvider>;
}
