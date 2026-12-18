import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Local values come from supabase/.env.local; CI sets the same variables directly.
const envFile = new URL('./.env.local', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
