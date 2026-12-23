import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { colors } from '@hackathon/tokens';
import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { CrystalChip } from '@/components/ui/crystal-chip';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('CrystalChip', () => {
  it('reads the balance as "15 cristais" and shows the number', async () => {
    await renderWithTheme(<CrystalChip amount={15} />);
    expect(screen.getByLabelText('15 cristais')).toBeOnTheScreen();
  });

  it('singular: "1 cristal"', async () => {
    await renderWithTheme(<CrystalChip amount={1} />);
    expect(screen.getByLabelText('1 cristal')).toBeOnTheScreen();
  });

  it('on the way: "+20 a caminho" on a gold surface with a dashed gold border', async () => {
    await renderWithTheme(<CrystalChip amount={20} variant="pending" />);
    const chip = screen.getByLabelText('20 cristais a caminho');
    expect(StyleSheet.flatten(chip.props.style)).toMatchObject({
      borderStyle: 'dashed',
      borderColor: colors.light.gold,
      backgroundColor: colors.light['gold-surface'],
    });
    expect(screen.getByText('+20 a caminho', { includeHiddenElements: true })).toBeOnTheScreen();
  });
});
