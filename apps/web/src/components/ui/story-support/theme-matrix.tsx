import type { ReactNode } from 'react';
import { THEME_NAMES, themeIds } from './themes';

/**
 * Renders the same content once per theme, each panel with its own data-theme. The tokens are
 * read where they are used, so every panel shows its theme, and the axe check covers all four.
 * The font scale and the dyslexia font still come from the toolbar (on <html>).
 */
export function ThemeMatrix({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      {themeIds.map((theme) => (
        <section
          key={theme}
          data-theme={theme}
          aria-label={THEME_NAMES[theme]}
          className="flex flex-col gap-4 rounded-lg border-thin border-line bg-surface-page p-4 text-ink"
        >
          <p className="font-display text-title-md">{THEME_NAMES[theme]}</p>
          {children}
        </section>
      ))}
    </div>
  );
}
