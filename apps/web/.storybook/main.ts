import { defineMain } from '@storybook/nextjs-vite/node';
import tailwindcss from '@tailwindcss/vite';
import { PREBUNDLED_DEPENDENCIES } from './optimize-deps.mts';

// Storybook for Next.js on Vite: the framework Storybook recommends for Next, and the one the
// Vitest addon needs. The web build (next build) never sees these files.
export default defineMain({
  framework: '@storybook/nextjs-vite',
  core: { disableTelemetry: true },
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  // pseudo-states forces :hover and :focus-visible in the "Hover" and "Foco" stories, so those
  // states can be seen (and checked by axe) without a mouse or keyboard.
  addons: [
    '@storybook/addon-docs',
    '@storybook/addon-a11y',
    '@storybook/addon-vitest',
    'storybook-addon-pseudo-states',
  ],
  // The web compiles Tailwind with the Turbopack loader; here Vite's Tailwind plugin does the same
  // with the same globals.css. optimizeDeps: see optimize-deps.mts.
  async viteFinal(config) {
    const { mergeConfig } = await import('vite');
    return mergeConfig(config, {
      plugins: [tailwindcss()],
      optimizeDeps: { include: PREBUNDLED_DEPENDENCIES },
    });
  },
});
