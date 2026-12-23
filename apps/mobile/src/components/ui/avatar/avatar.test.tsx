import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { colors, size } from '@hackathon/tokens';
import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Avatar', () => {
  it('shows 2 initials, the first and last names (initials of the core)', async () => {
    await renderWithTheme(<Avatar name="Luísa Maria Souza" color="gold" />);
    expect(screen.getByText('LS', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('is an image named by the full name, on the palette color', async () => {
    await renderWithTheme(<Avatar name="Luísa Souza" color="gold" />);
    const avatar = screen.getByRole('image', { name: 'Luísa Souza' });
    expect(StyleSheet.flatten(avatar.props.style)).toMatchObject({
      backgroundColor: colors.light['avatar-gold'],
      width: size['icon-lg'],
    });
    expect(StyleSheet.flatten(screen.getByText('LS', { includeHiddenElements: true }).props.style).color).toBe(
      colors.light['on-avatar-gold'],
    );
  });

  it.each([
    ['sm', 32],
    ['md', 40],
    ['lg', 64],
  ] as const)('%s is %i', async (avatarSize, side) => {
    await renderWithTheme(<Avatar name="João Souza" color="dusk" size={avatarSize} />);
    expect(StyleSheet.flatten(screen.getByRole('image', { name: 'João Souza' }).props.style).width).toBe(side);
  });

  it('decorative: hidden when the name is said next to it', async () => {
    await renderWithTheme(<Avatar name="João Souza" decorative />);
    expect(screen.queryByRole('image')).toBeNull();
  });

  it('an unknown color falls back to a neutral surface', async () => {
    await renderWithTheme(<Avatar name="Ana Souza" color="purple" />);
    expect(StyleSheet.flatten(screen.getByRole('image', { name: 'Ana Souza' }).props.style).backgroundColor).toBe(
      colors.light['surface-sunken'],
    );
  });
});
