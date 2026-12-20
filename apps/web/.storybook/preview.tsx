import addonA11y from '@storybook/addon-a11y';
import addonDocs from '@storybook/addon-docs';
import { definePreview } from '@storybook/nextjs-vite';
import addonPseudoStates from 'storybook-addon-pseudo-states';
// Same fonts and styles as src/app/layout.tsx.
import '@fontsource/fraunces/500.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/opendyslexic/400.css';
import '@fontsource/opendyslexic/700.css';
import '../src/app/globals.css';
import { THEME_NAMES, themeIds } from '../src/components/ui/story-support/themes';

type Globals = { theme?: string; fontScale?: string; font?: string };

/** Applies the toolbar choices to <html> as data-*, the way the web applies them. */
function applyGlobals({ theme = 'light', fontScale = '2', font = 'default' }: Globals) {
  const root = document.documentElement;
  root.lang = 'pt-BR';
  root.dataset.theme = theme;
  root.dataset.fontScale = fontScale;
  if (font === 'dyslexia') root.dataset.font = 'dyslexia';
  else delete root.dataset.font;
}

export default definePreview({
  addons: [addonDocs(), addonA11y(), addonPseudoStates()],
  globalTypes: {
    theme: {
      description: 'Tema (data-theme)',
      toolbar: {
        title: 'Tema',
        icon: 'paintbrush',
        items: themeIds.map((id) => ({ value: id, title: THEME_NAMES[id] })),
        dynamicTitle: true,
      },
    },
    fontScale: {
      description: 'Escala de fonte (data-font-scale)',
      toolbar: {
        title: 'Escala',
        icon: 'zoom',
        items: ['1', '2', '3', '4'].map((level) => ({ value: level, title: `Escala ${level}` })),
        dynamicTitle: true,
      },
    },
    font: {
      description: 'Fonte para dislexia (data-font)',
      toolbar: {
        title: 'Fonte',
        icon: 'paragraph',
        items: [
          { value: 'default', title: 'Fonte padrão' },
          { value: 'dyslexia', title: 'Fonte para dislexia' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light', fontScale: '2', font: 'default' },
  decorators: [
    (Story, { globals }) => {
      applyGlobals(globals as Globals);
      return <Story />;
    },
  ],
  parameters: {
    layout: 'padded',
    // Every story runs axe; a violation fails its test (Vitest addon) instead of only showing up.
    a11y: { test: 'error' },
  },
});
