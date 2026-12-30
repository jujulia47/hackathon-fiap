import { readFileSync } from 'node:fs';
import { AVATAR_COLORS, DAY_PERIODS, FONT_SCALE_LEVELS, TASK_CATEGORIES, THEMES } from '@hackathon/core';
import {
  borderWidth,
  colors,
  elevation,
  fontScale,
  opacity,
  size,
  themeIds,
  themedBorderWidth,
} from '@hackathon/tokens';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../generated/tokens.css', import.meta.url), 'utf8');
const expectedThemes = ['light', 'dark', 'contrast-light', 'contrast-dark'];

describe('colors', () => {
  it('has the four themes', () => {
    expect([...themeIds].sort()).toEqual([...expectedThemes].sort());
    expect(Object.keys(colors).sort()).toEqual([...expectedThemes].sort());
  });

  it('has the same keys in every theme', () => {
    const reference = Object.keys(colors.light).sort();
    expect(reference.length).toBeGreaterThan(0);
    for (const id of themeIds) {
      expect(Object.keys(colors[id]).sort(), id).toEqual(reference);
    }
  });

  it('has no empty color', () => {
    for (const id of themeIds) {
      for (const [name, value] of Object.entries(colors[id])) {
        expect(value.trim(), `${id}/${name}`).not.toBe('');
      }
    }
  });
});

/** WCAG relative luminance of a #rrggbb color. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [
    number,
    number,
    number,
  ];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

const isHighContrast = (id: string) => id.startsWith('contrast-');

describe('state colors', () => {
  it.each(['primary-hover', 'danger-hover', 'on-error'])('%s exists in the four themes', (name) => {
    for (const id of themeIds) {
      expect(colors[id], id).toHaveProperty(name);
      expect(css).toMatch(new RegExp(`\\[data-theme="${id}"\\] \\{[^}]*--${name}: #[0-9a-f]{6};`));
    }
  });

  it('primary-hover and danger-hover keep the same values as before in light and dark', () => {
    for (const id of ['light', 'dark'] as const) {
      expect(colors[id]['primary-hover']).toBe(colors[id]['primary-ink']);
      expect(colors[id]['danger-hover']).toBe(colors[id]['error-surface']);
    }
  });

  // AA (4.5:1) in light and dark, AAA (7:1) in the high contrast themes.
  it.each(themeIds)('text on the hover and error backgrounds meets the target contrast in %s', (id) => {
    const minimum = isHighContrast(id) ? 7 : 4.5;
    const theme = colors[id];
    expect(contrast(theme['on-primary'], theme['primary-hover'])).toBeGreaterThanOrEqual(minimum);
    expect(contrast(theme.error, theme['danger-hover'])).toBeGreaterThanOrEqual(minimum);
    expect(contrast(theme['on-error'], theme.error)).toBeGreaterThanOrEqual(minimum);
  });

  it.each(themeIds.filter(isHighContrast))('in %s the hover background differs from the normal one', (id) => {
    const theme = colors[id];
    expect(theme['primary-hover']).not.toBe(theme.primary);
    expect(theme['danger-hover']).not.toBe(theme['surface-card']);
    expect(themedBorderWidth[id]['hover-edge']).toBe(borderWidth['border-thick']);
  });
});

describe('avatar colors', () => {
  const avatarNames = (prefix: string) =>
    Object.keys(colors.light)
      .filter((name) => name.startsWith(prefix))
      .map((name) => name.slice(prefix.length))
      .sort();

  it('has one avatar-<color> and one on-avatar-<color> per color of AVATAR_COLORS in the core', () => {
    expect(avatarNames('avatar-')).toEqual([...AVATAR_COLORS].sort());
    expect(avatarNames('on-avatar-')).toEqual([...AVATAR_COLORS].sort());
  });

  // AA (4.5:1) in light and dark, AAA (7:1) in the high contrast themes.
  it.each(themeIds)('the initials meet the target contrast in %s', (id) => {
    const minimum = isHighContrast(id) ? 7 : 4.5;
    const theme = colors[id] as Record<string, string>;
    for (const color of AVATAR_COLORS) {
      const background = theme[`avatar-${color}`] ?? '';
      const text = theme[`on-avatar-${color}`] ?? '';
      expect(contrast(text, background), `${id}/${color}`).toBeGreaterThanOrEqual(minimum);
    }
  });
});

describe('elevation', () => {
  // Borders, not shadows: in every theme the overlay token is a 1px line edge (no box shadow).
  it.each(themeIds)('elevation-overlay is a 1px line edge, never a shadow, in %s', (id) => {
    expect(elevation[id]['elevation-overlay']).toEqual({ kind: 'edge', width: 1, color: 'line' });
    expect(css).toMatch(
      new RegExp(`\\[data-theme="${id}"\\] \\{[^}]*--elevation-overlay: inset 0 0 0 1px var\\(--line\\);`),
    );
  });

  it('no box shadow other than the 1px edges', () => {
    expect(css).not.toMatch(/--elevation-overlay: 0px/);
  });

  it('has the elevation-overlay utility', () => {
    expect(css).toContain('@utility elevation-overlay {\n  box-shadow: var(--elevation-overlay);\n}');
  });
});

describe('durations', () => {
  it('the spinner turns in 800ms and the skeleton shimmers in 1.6s; both are 0 under reduced motion', () => {
    expect(css).toMatch(/--duration-spinner: 800ms;/);
    expect(css).toMatch(/--duration-shimmer: 1600ms;/);
    expect(css).toMatch(/--duration-spinner: 0ms;/);
    expect(css).toMatch(/--duration-shimmer: 0ms;/);
  });
});

describe('border, opacity and size', () => {
  it('has the border widths, the disabled opacity and the new sizes', () => {
    expect(borderWidth).toEqual({ 'border-thin': 1, 'border-thick': 2 });
    expect(opacity['opacity-disabled']).toBe(0.6);
    expect(size['control-sm']).toBe(32);
    expect(size['tap-target-lg']).toBe(56);
    expect(size['avatar-lg']).toBe(64);
    expect(size['control-md']).toBe(40);
    expect(size['state-art']).toBe(96);
    expect(size['content-narrow']).toBe(448);
    expect(size['content-wide']).toBe(1120);
    expect(size.sidebar).toBe(256);
  });

  it.each(['hover-edge', 'surface-edge'] as const)('has %s in every theme: nothing in light and dark', (name) => {
    expect(Object.keys(themedBorderWidth).sort()).toEqual([...expectedThemes].sort());
    expect(themedBorderWidth.light[name]).toBe(0);
    expect(themedBorderWidth.dark[name]).toBe(0);
    for (const id of themeIds) {
      expect(css).toMatch(new RegExp(`\\[data-theme="${id}"\\] \\{[^}]*--${name}: \\d+px;`));
    }
  });

  // In the high contrast themes surface-card and surface-page are (almost) the same, so the
  // background alone cannot separate areas: surface-edge draws a line there.
  it.each(themeIds.filter(isHighContrast))('in %s the surfaces get an edge', (id) => {
    expect(contrast(colors[id]['surface-card'], colors[id]['surface-page'])).toBeLessThan(1.1);
    expect(themedBorderWidth[id]['surface-edge']).toBe(borderWidth['border-thin']);
    expect(css).toContain('box-shadow: inset 0 0 0 var(--surface-edge) var(--line);');
  });

  it.each(['border-thin', 'border-thick', 'outline-thick', 'outline-offset-thick', 'decoration-thick', 'hover-edge', 'surface-edge', 'opacity-disabled'])(
    'has the %s utility',
    (name) => {
      expect(css).toContain(`@utility ${name} {`);
    },
  );

  it('exposes control-sm and content-narrow as spacing for min-h and max-w', () => {
    expect(css).toContain('--spacing-control-sm: 32px;');
    expect(css).toContain('--spacing-content-narrow: 448px;');
  });
});

describe('fontScale', () => {
  it('has four levels in ascending order', () => {
    const values = ([1, 2, 3, 4] as const).map((level) => fontScale[level]);
    expect(Object.keys(fontScale)).toHaveLength(4);
    for (const [index, value] of values.entries()) {
      expect(value).toBeGreaterThan(values[index - 1] ?? 0);
    }
  });
});

describe('parity with the preferences of the core', () => {
  it('has one theme per fixed theme of the core', () => {
    expect([...themeIds]).toEqual([...THEMES]);
  });

  it('has one font-scale factor per level of the core', () => {
    expect(Object.keys(fontScale).map(Number)).toEqual([...FONT_SCALE_LEVELS]);
  });

});

const PERIOD_PARTS = ['page', 'line', 'accent', 'band', 'band-ink'] as const;

describe('period ambient (colored layer, 26/12/2026)', () => {
  it('has page, line, accent, band and band-ink per period of the core, and none of the old period-* tokens', () => {
    const periodNames = Object.keys(colors.light).filter((name) => name.startsWith('period-')).sort();
    expect(periodNames).toEqual(DAY_PERIODS.flatMap((period) => PERIOD_PARTS.map((part) => `period-${period}-${part}`)).sort());
  });

  // AA (4.5:1) in light and dark, AAA (7:1) in the high contrast themes.
  it.each(themeIds)('band-ink on band, accent on page (3:1) and ink, ink-muted on page in %s', (id) => {
    const minimum = isHighContrast(id) ? 7 : 4.5;
    const theme = colors[id] as Record<string, string>;
    for (const period of DAY_PERIODS) {
      const token = (part: string) => theme[`period-${period}-${part}`] ?? '';
      expect(contrast(token('band-ink'), token('band')), `${id}/${period} band`).toBeGreaterThanOrEqual(minimum);
      // The accent is the 2px border of the "Agora" card: a component edge (WCAG 1.4.11).
      expect(contrast(token('accent'), token('page')), `${id}/${period} accent`).toBeGreaterThanOrEqual(3);
      expect(contrast(theme.ink ?? '', token('page')), `${id}/${period} ink`).toBeGreaterThanOrEqual(minimum);
      expect(contrast(theme['ink-muted'] ?? '', token('page')), `${id}/${period} ink-muted`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('the dark theme has one ambient for the four periods', () => {
    for (const part of PERIOD_PARTS) {
      const values = new Set(DAY_PERIODS.map((period) => (colors.dark as Record<string, string>)[`period-${period}-${part}`]));
      expect(values.size, part).toBe(1);
    }
  });

  it.each(themeIds.filter(isHighContrast))('in %s the period has no tone: the neutral tokens', (id) => {
    const theme = colors[id] as Record<string, string>;
    for (const period of DAY_PERIODS) {
      expect(theme[`period-${period}-page`]).toBe(theme['surface-page']);
      expect(theme[`period-${period}-line`]).toBe(theme.line);
      expect(theme[`period-${period}-accent`]).toBe(theme.focus);
      expect(theme[`period-${period}-band`]).toBe(theme['surface-sunken']);
      expect(theme[`period-${period}-band-ink`]).toBe(theme.ink);
    }
  });
});

describe('map fog (B5-3)', () => {
  it('has a day and a night fog, the same in every theme (the illustration does not change with the theme)', () => {
    for (const name of ['map-fog-day', 'map-fog-night'] as const) {
      const values = new Set(themeIds.map((id) => (colors[id] as Record<string, string>)[name]));
      expect(values.size, name).toBe(1);
      expect([...values][0]).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe('category colors', () => {
  it('has category-<key>-surface and -ink per category of the core', () => {
    const names = Object.keys(colors.light).filter((name) => name.startsWith('category-')).sort();
    expect(names).toEqual(TASK_CATEGORIES.flatMap((key) => [`category-${key}-ink`, `category-${key}-surface`]).sort());
  });

  it.each(themeIds)('the ink on the surface meets the target contrast in %s', (id) => {
    const minimum = isHighContrast(id) ? 7 : 4.5;
    const theme = colors[id] as Record<string, string>;
    for (const key of TASK_CATEGORIES) {
      const ratio = contrast(theme[`category-${key}-ink`] ?? '', theme[`category-${key}-surface`] ?? '');
      expect(ratio, `${id}/${key}`).toBeGreaterThanOrEqual(minimum);
    }
  });

  it.each(themeIds.filter(isHighContrast))('in %s the square is a card with the line edge', (id) => {
    const theme = colors[id] as Record<string, string>;
    for (const key of TASK_CATEGORIES) {
      expect(theme[`category-${key}-surface`]).toBe(theme['surface-card']);
      expect(theme[`category-${key}-ink`]).toBe(theme.ink);
    }
    expect(themedBorderWidth[id]['surface-edge']).toBe(borderWidth['border-thin']);
  });

  it('cards are white in the light theme', () => {
    expect(colors.light['surface-card']).toBe('#ffffff');
  });
});

describe('tokens.css', () => {
  it.each(expectedThemes)('has the %s theme selector', (id) => {
    expect(css).toContain(`[data-theme="${id}"]`);
  });

  it('has the Tailwind @theme block', () => {
    expect(css).toMatch(/^@theme \{/m);
  });

  it.each(['color', 'radius', 'text', 'font'])('clears the default --%s-* scale first', (name) => {
    const reset = css.indexOf(`  --${name}-*: initial;`);
    expect(reset).toBeGreaterThan(-1);
    // A reset placed after our own tokens would remove them.
    expect(css.slice(css.indexOf('@theme {'), reset)).not.toMatch(
      new RegExp(`^ {2}--${name}-[a-z]`, 'm'),
    );
  });

  it('has the zero and size spacing steps', () => {
    expect(css).toContain('--spacing-0: 0px;');
    expect(css).toContain('--spacing-tap-target: 48px;');
  });
});
