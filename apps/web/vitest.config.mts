import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import { PREBUNDLED_DEPENDENCIES } from './.storybook/optimize-deps.mts';

const dirname = path.dirname(fileURLToPath(import.meta.url));

// The same marker the Storybook CLI sets. next.config.ts reads it to skip the Supabase env check,
// since the story tests load the Next config but never reach Supabase.
process.env.STORYBOOK ??= 'true';

// Three projects:
// - unit: Testing Library tests (*.test.tsx) in jsdom.
// - unit-browser: tests that need a real browser (*.browser.test.tsx), such as the native <dialog>
//   with showModal, Esc and focus. Chromium through Playwright, with real keyboard input.
//   unit and unit-browser run in `npm test` and turbo test.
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
          exclude: ['src/**/*.browser.test.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: ['./vitest.setup.ts'],
        },
      },
      {
        resolve: { alias: { '@': path.join(dirname, 'src') } },
        // next/link reads process.env, which only Next defines in the browser.
        define: { 'process.env': JSON.stringify({ NODE_ENV: 'test' }) },
        // Same reason as the stories (.storybook/optimize-deps.mts): no re-optimization mid-run.
        optimizeDeps: { include: PREBUNDLED_DEPENDENCIES },
        test: {
          name: 'unit-browser',
          include: ['src/**/*.browser.test.{ts,tsx}'],
          setupFiles: ['./vitest.setup.ts'],
          browser: {
            enabled: true,
            provider: playwright({}),
            headless: true,
            instances: [{ browser: 'chromium' }],
          },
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
