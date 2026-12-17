import { readFileSync } from 'node:fs';
import { colors, fontScale, themeIds } from '@hackathon/tokens';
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

describe('fontScale', () => {
  it('has four levels in ascending order', () => {
    const values = ([1, 2, 3, 4] as const).map((level) => fontScale[level]);
    expect(Object.keys(fontScale)).toHaveLength(4);
    for (const [index, value] of values.entries()) {
      expect(value).toBeGreaterThan(values[index - 1] ?? 0);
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
