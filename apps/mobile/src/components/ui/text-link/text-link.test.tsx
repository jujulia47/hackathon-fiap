import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { colors, size } from '@hackathon/tokens';
import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Text } from '@/components/ui/text';
import { TextLink } from '@/components/ui/text-link';
import { fabricStyleProblems } from '@/testing/fabric-styles';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

const styleOf = (element: { props: { style?: unknown } }) => StyleSheet.flatten(element.props.style as never) as Record<string, unknown>;

// "Link solto, sem sublinhado; link dentro de frase, sublinhado" (docs/design-system/README.md).
describe('TextLink', () => {
  it('loose: a link of 48dp in primary-ink, never underlined, released or pressed; only the background changes', async () => {
    const onPress = jest.fn();
    await renderWithTheme(
      <>
        <TextLink onPress={onPress}>Ver a semana</TextLink>
        <TextLink testOnly_pressed>Catálogo de componentes</TextLink>
      </>,
    );
    const link = screen.getByRole('link', { name: 'Ver a semana' });
    expect(styleOf(link)).toMatchObject({ minHeight: size['tap-target'], backgroundColor: 'transparent' });
    const label = styleOf(screen.getByText('Ver a semana'));
    expect(label.color).toBe(colors.light['primary-ink']);
    expect(label.textDecorationLine).toBeUndefined();

    expect(styleOf(screen.getByRole('link', { name: 'Catálogo de componentes' })).backgroundColor).toBe(colors.light['surface-sunken']);
    expect(styleOf(screen.getByText('Catálogo de componentes')).textDecorationLine).toBeUndefined();

    await fireEvent.press(link);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(fabricStyleProblems(screen.container)).toEqual([]);
  });

  it('inline: inside the sentence, underlined in primary-ink, and a link for screen readers', async () => {
    const onPress = jest.fn();
    await renderWithTheme(
      <Text>
        Quer mudar a cor do app?{' '}
        <TextLink inline onPress={onPress}>
          Abrir as preferências
        </TextLink>
      </Text>,
    );
    const link = screen.getByRole('link', { name: 'Abrir as preferências' });
    expect(styleOf(link)).toMatchObject({ textDecorationLine: 'underline', color: colors.light['primary-ink'] });
    await fireEvent.press(link);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('in the high contrast theme, the loose link keeps the theme\'s primary-ink', async () => {
    await renderWithTheme(<TextLink>Ver a semana</TextLink>, { theme: 'contrast-dark' });
    expect(styleOf(screen.getByText('Ver a semana')).color).toBe(colors['contrast-dark']['primary-ink']);
  });
});
