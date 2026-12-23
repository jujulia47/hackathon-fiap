/// <reference types="node" />
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { TASK_CATEGORIES } from '@hackathon/core';
import { colors, size } from '@hackathon/tokens';
import { screen } from '@testing-library/react-native';
import { execFileSync } from 'node:child_process';

import { CATEGORY_ICONS, ICONS, Icon, taskIconName, type IconName } from '@/components/icons';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('icon data', () => {
  it('matches the SVG files of the Design System (npm run icons regenerates it)', () => {
    expect(() =>
      execFileSync(process.execPath, ['scripts/generate-icons.mjs', '--check'], { stdio: 'pipe' }),
    ).not.toThrow();
  });

  it.each([
    'check',
    'alert',
    'info',
    'hand',
    'pause',
    'play',
    'clock',
    'crystal',
    'back',
    'close',
    'postpone',
  ] as const)('has %s', (name) => {
    expect(ICONS[name].length).toBeGreaterThan(0);
  });

  it('has an icon for every task category', () => {
    for (const category of TASK_CATEGORIES) expect(ICONS[CATEGORY_ICONS[category]]).toBeDefined();
  });

  it('draws a task icon the set has, and the category icon for the others', () => {
    expect(taskIconName({ icon: 'backpack', category: 'school' })).toBe('backpack');
    expect(taskIconName({ icon: 'tooth', category: 'self_care' })).toBe('toothbrush');
    expect(taskIconName({ icon: 'broom', category: 'home' })).toBe('house');
    expect(taskIconName({ icon: 'constructor', category: 'leisure' })).toBe(CATEGORY_ICONS.leisure);
  });
});

describe('Icon', () => {
  it('is decorative by default: hidden from screen readers', async () => {
    await renderWithTheme(<Icon name="check" testID="icon" />);
    expect(screen.queryByTestId('icon')).toBeNull();
    expect(screen.getByTestId('icon', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('alone, it has a label and the image role', async () => {
    await renderWithTheme(<Icon name="close" label="Fechar" />);
    expect(screen.getByRole('image', { name: 'Fechar' })).toBeOnTheScreen();
  });

  it.each(['icon-sm', 'icon-md', 'icon-lg'] as const)('%s: size and color by token', async (iconSize) => {
    await renderWithTheme(<Icon name="crystal" size={iconSize} color="gold" testID="icon" />);
    const svg = screen.getByTestId('icon', { includeHiddenElements: true }).children[0] as unknown as {
      props: { width: number; stroke: string };
    };
    expect(svg.props.width).toBe(size[iconSize]);
    expect(svg.props.stroke).toBe(colors.light.gold);
  });

  it('draws every icon without errors', async () => {
    for (const name of Object.keys(ICONS) as IconName[]) {
      await renderWithTheme(<Icon name={name} label={name} />);
      expect(screen.getByRole('image', { name })).toBeOnTheScreen();
    }
  });
});
