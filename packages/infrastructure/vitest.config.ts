import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// The integration tests use the local Supabase. CI sets SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and
// SUPABASE_SECRET_KEY from `supabase status`; on a developer machine they come from
// supabase/.env.local, read only when they are not set.
const envFile = new URL('../../supabase/.env.local', import.meta.url);
if (!process.env.SUPABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
