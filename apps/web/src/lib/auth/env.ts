// Supabase settings for the web app. NEXT_PUBLIC_ values are inlined at build time, so each one
// is read with its literal name (a dynamic process.env[name] would not be inlined in the browser).

function readSupabaseEnv() {
  return {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim(),
  };
}

// Only the names are reported, never the values.
function missingEnvError(env: ReturnType<typeof readSupabaseEnv>): Error {
  const missing = Object.entries(env)
    .filter(([, value]) => !value)
    .map(([name]) => name);
  return new Error(
    `Missing ${missing.join(' and ')}. ` +
      'Locally, copy apps/web/.env.example to apps/web/.env.local; in CI or hosting, set them in the environment.',
  );
}

// Called from next.config.ts, so next dev, next build and next start stop before doing any work
// when a value is missing or blank.
export function assertSupabaseEnv(): void {
  supabaseSettings();
}

export function supabaseSettings() {
  const env = readSupabaseEnv();
  const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key } = env;
  if (!url || !key) throw missingEnvError(env);
  return { url, key };
}
