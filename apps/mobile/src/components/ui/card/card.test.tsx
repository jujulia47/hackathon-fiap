import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { borderWidth, colors, radius, spacing } from '@hackathon/tokens';
import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Text } from '@/components/ui/text';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

const boxOf = (text: string) => {
  let node = screen.getByText(text).parent;
  while (node && StyleSheet.flatten(node.props.style)?.borderRadius === undefined) node = node.parent;
  return StyleSheet.flatten(node?.props.style);
};

describe('Card', () => {
  it('is a surface-card (white in the light theme) with the period\'s line, radius-lg and no shadow; title is a header', async () => {
    await renderWithTheme(<Card title="Hoje" />);
    expect(screen.getByRole('header', { name: 'Hoje' })).toBeOnTheScreen();
    const box = boxOf('Hoje');
    expect(box).toMatchObject({
      backgroundColor: colors.light['surface-card'],
      borderWidth: borderWidth['border-thin'],
      // The tests' clock is 10h in São Paulo: the morning's line.
      borderColor: colors.light['period-morning-line'],
      borderRadius: radius['radius-lg'],
      padding: spacing['space-4'],
    });
    expect(box.shadowOpacity).toBeUndefined();
    expect(box.elevation).toBeUndefined();
  });

  it.each([
    ['sm', 'space-3'],
    ['md', 'space-4'],
    ['lg', 'space-6'],
  ] as const)('%s padding is %s', async (cardSize, token) => {
    await renderWithTheme(<Card size={cardSize} title="Cartão" />);
    expect(boxOf('Cartão').padding).toBe(spacing[token]);
  });

  it('sunken has no border of its own (never a box inside a box), except the high contrast surface edge', async () => {
    await renderWithTheme(<Card variant="sunken" title="Recuado" />);
    expect(boxOf('Recuado')).toMatchObject({ borderWidth: 0, backgroundColor: colors.light['surface-sunken'] });
    await renderWithTheme(<Card variant="sunken" title="Contraste" />, { theme: 'contrast-dark' });
    expect(boxOf('Contraste').borderWidth).toBe(1);
  });

  it('interactive: the whole card is one button, named by its texts', async () => {
    const onPress = jest.fn();
    await renderWithTheme(
      <Card variant="interactive" title="Arrumar a mochila" onPress={onPress}>
        <Text>Hoje às 20:00</Text>
      </Card>,
    );
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);
    await fireEvent.press(buttons[0]);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Arrumar a mochila/ })).toBeOnTheScreen();
  });

  it('a list inside a card is separated by thin dividers, not boxes', async () => {
    await renderWithTheme(
      <Card title="Lista">
        <Text>Um</Text>
        <Divider />
        <Text>Dois</Text>
      </Card>,
    );
    const divider = screen.getByTestId('divider', { includeHiddenElements: true });
    expect(StyleSheet.flatten(divider.props.style)).toMatchObject({
      height: borderWidth['border-thin'],
      backgroundColor: colors.light.line,
    });
  });
});
