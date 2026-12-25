// The public settings of the app. Expo inlines EXPO_PUBLIC_* at build time, only when written in
// full (process.env.EXPO_PUBLIC_X), so each one is read by name here.

export interface SupabaseSettings {
  url: string;
  /** The publishable key: public by nature, protected by the RLS. */
  key: string;
}

/** Throws a clear message when apps/mobile/.env.local (or the EAS profile) lacks a value. */
export function supabaseSettings(): SupabaseSettings {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
  if (!/^https?:\/\/\S+$/.test(url) || key.trim() === '' || key.startsWith('PREENCHER')) {
    throw new Error(
      'EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY are missing. Copy apps/mobile/.env.example to .env.local (or fill the EAS profile).',
    );
  }
  return { url, key };
}

/** True when both values are there. Without them the root shows the configuration error instead of the app. */
export function hasSupabaseSettings(): boolean {
  try {
    supabaseSettings();
    return true;
  } catch {
    return false;
  }
}
