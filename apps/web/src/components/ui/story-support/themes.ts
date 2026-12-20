import { themeIds, type ThemeId } from '@hackathon/tokens';

// Names of the themes as in packages/tokens/tokens.json. Used by the Storybook toolbar and by
// the "Todos os estados" stories; the web's own theme picker will take its texts from messages.
export const THEME_NAMES: Record<ThemeId, string> = {
  light: 'Pergaminho (claro)',
  dark: 'Noite (escuro)',
  'contrast-light': 'Alto contraste claro',
  'contrast-dark': 'Alto contraste escuro',
};

export { themeIds, type ThemeId };
