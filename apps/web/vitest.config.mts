import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

const dirname = path.dirname(fileURLToPath(import.meta.url));

// The same marker the Storybook CLI sets. next.config.ts reads it to skip the Supabase env check,
// since the story tests load the Next config but never reach Supabase.
process.env.STORYBOOK ??= 'true';

// Two projects:
// - unit: Testing Library tests (*.test.tsx) in jsdom. Runs in `npm test` and turbo test.
// - storybook: every story rendered in Chromium (Playwright), with its play function and the axe
//   check; a violation fails the test. Runs in `npm run test-storybook`.
export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias: { '@': path.join(dirname, 'src') } },
        test: {
          name: 'unit',
          include: ['src/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: ['./vitest.setup.ts'],
        },
      },
      {
        plugins: [storybookTest({ configDir: path.join(dirname, '.storybook'), storybookScript: 'npm run storybook' })],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            provider: playwright({}),
            headless: true,
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
