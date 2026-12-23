import { readFileSync } from 'node:fs';
import { AVATAR_COLORS, DAY_PERIODS, FONT_SCALE_LEVELS, THEMES } from '@hackathon/core';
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

  it('has a period-<period> and period-<period>-ink color per period of the core, in every theme', () => {
    for (const theme of themeIds) {
      for (const period of DAY_PERIODS) {
        expect(colors[theme]).toHaveProperty(`period-${period}`);
        expect(colors[theme]).toHaveProperty(`period-${period}-ink`);
      }
    }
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
