import { DEFAULT_SKILLS, TASK_CATEGORIES } from '@hackathon/core';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { CATEGORY_ICONS, ICONS, MARK_ICONS, SKILL_ICONS, TASK_ICON_KEYS, isTaskIconKey, skillIconName, taskIconName } from '@hackathon/icons';

const GENERATOR = fileURLToPath(new URL('../scripts/generate.mjs', import.meta.url));
const SOURCE_DIR = fileURLToPath(new URL('../../../design/ilustracoes/icones/', import.meta.url));

describe('icon data', () => {
  it('matches the SVG files (npm run build --workspace @hackathon/icons regenerates it)', () => {
    expect(() => execFileSync(process.execPath, [GENERATOR, '--check'], { stdio: 'pipe' })).not.toThrow();
  });

  it('has one icon per SVG file, all with the stroke of the Design System', () => {
    const files = readdirSync(SOURCE_DIR).filter((file) => file.endsWith('.svg'));
    expect(Object.keys(ICONS)).toHaveLength(files.length);
    for (const file of files) {
      const svg = readFileSync(`${SOURCE_DIR}${file}`, 'utf8');
      expect(svg, file).toMatch(/viewBox="0 0 24 24"/);
      expect(svg, file).toMatch(/stroke-width="2"/);
      expect(svg, file).toMatch(/stroke-linecap="round"/);
      expect(svg, file).toMatch(/stroke-linejoin="round"/);
      expect(svg, file).toMatch(/fill="none"/);
    }
  });

  it.each(['check', 'alert', 'info', 'hand', 'pause', 'play', 'clock', 'crystal', 'back', 'close', 'postpone'] as const)(
    'has %s',
    (name) => {
      expect(ICONS[name].length).toBeGreaterThan(0);
    },
  );
});

describe('task icons', () => {
  it('every category has an icon', () => {
    for (const category of TASK_CATEGORIES) expect(ICONS[CATEGORY_ICONS[category]]).toBeDefined();
  });

  it('every key of the picker draws its own icon, none falls back to the category', () => {
    expect(TASK_ICON_KEYS).toHaveLength(19);
    for (const key of TASK_ICON_KEYS) expect(ICONS[taskIconName({ icon: key, category: 'home' })]).toBeDefined();
    expect(taskIconName({ icon: 'broom', category: 'school' })).toBe('broom');
    expect(taskIconName({ icon: 'tooth', category: 'home' })).toBe('toothbrush');
  });

  it('an unknown key (or an inherited name) shows the category icon', () => {
    expect(isTaskIconKey('constructor')).toBe(false);
    expect(taskIconName({ icon: 'constructor', category: 'leisure' })).toBe(CATEGORY_ICONS.leisure);
    expect(taskIconName({ icon: 'rocket', category: 'school' })).toBe('book');
  });

  it('every default skill (its icon is its key) draws its own icon', () => {
    expect(Object.keys(SKILL_ICONS).sort()).toEqual(DEFAULT_SKILLS.map((skill) => skill.key).sort());
    for (const { key } of DEFAULT_SKILLS) expect(ICONS[skillIconName(key)]).toBeDefined();
    expect(skillIconName('organization')).toBe('backpack');
  });

  it("a family's own skill with a task icon draws it; anything else draws the star", () => {
    expect(skillIconName('plant')).toBe('plant');
    expect(skillIconName('rocket')).toBe('star');
    expect(skillIconName('constructor')).toBe('star');
  });

  it('the marks: foot, bell and hand, each its own icon', () => {
    expect(MARK_ICONS).toEqual({ independent: 'footprint', reminded: 'bell', helped: 'hand' });
    for (const icon of Object.values(MARK_ICONS)) expect(ICONS[icon]).toBeDefined();
  });
});
