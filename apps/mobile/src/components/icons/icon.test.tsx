import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { colors, size } from '@hackathon/tokens';
import { screen } from '@testing-library/react-native';

import { CATEGORY_ICONS, ICONS, Icon, taskIconName, type IconName } from '@/components/icons';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('icon data (from packages/icons)', () => {
  it('draws a task icon by its key, and the category icon for an unknown key', () => {
    expect(taskIconName({ icon: 'broom', category: 'home' })).toBe('broom');
    expect(taskIconName({ icon: 'rocket', category: 'leisure' })).toBe(CATEGORY_ICONS.leisure);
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
