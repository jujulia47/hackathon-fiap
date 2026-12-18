import { defineConfig, devices } from '@playwright/test';

// End-to-end tests against the production build (next start), never next dev: prefetching,
// Partial Prerendering and the Server Action redirects only behave like production there.
// Needs the local Supabase running (npx supabase start) and apps/web/.env.local pointing at it.
const PORT = 3100;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // test:e2e builds first, so this serves the code under test.
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
