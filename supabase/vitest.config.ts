import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// CI sets SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY from `supabase status`.
// On a developer machine they come from supabase/.env.local, read only when they are not set.
const envFile = new URL('./.env.local', import.meta.url);
if (!process.env.SUPABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // One file at a time: the system jobs (run_all_families) touch every family in the database,
    // and must not race with the other files' data.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
