import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The suggested time spent on one occurrence, kept on this phone only (never in the database): it
 * survives closing the app, so the clock goes on from where it was.
 */
export interface SavedTimer {
  elapsedSeconds: number;
  /** The child paused the clock (or the app paused it: help asked, app in the background). */
  paused: boolean;
}

const keyFor = (occurrenceId: string) => `suggested-timer:${occurrenceId}`;

function isSavedTimer(value: unknown): value is SavedTimer {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as SavedTimer).elapsedSeconds === 'number' &&
    typeof (value as SavedTimer).paused === 'boolean'
  );
}

/** What was saved for the occurrence, or null (nothing yet, or unreadable). Never fails. */
export async function loadTimer(occurrenceId: string): Promise<SavedTimer | null> {
  try {
    const raw = await AsyncStorage.getItem(keyFor(occurrenceId));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return isSavedTimer(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Saves the time spent. A failure only loses the latest seconds: never shown to the child. */
export async function saveTimer(occurrenceId: string, timer: SavedTimer): Promise<void> {
  try {
    await AsyncStorage.setItem(keyFor(occurrenceId), JSON.stringify(timer));
  } catch {
    // Nothing to do: the clock is a suggestion.
  }
}
