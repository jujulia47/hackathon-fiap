import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// The integration tests use the local Supabase. Values come from supabase/.env.local;
// CI sets the same variables directly.
const envFile = new URL('../../supabase/.env.local', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
