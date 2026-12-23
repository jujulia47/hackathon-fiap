import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { colors } from '@hackathon/tokens';
import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ErrorState } from '@/components/ui/error-state';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ErrorState', () => {
  it('says what happened and offers "Tentar de novo"', async () => {
    const onRetry = jest.fn();
    await renderWithTheme(<ErrorState title="Não conseguimos abrir o mapa agora." onRetry={onRetry} />);
    expect(screen.getByRole('header', { name: 'Não conseguimos abrir o mapa agora.' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('the text stays in the normal colors (error only on the icon)', async () => {
    await renderWithTheme(<ErrorState title="Algo deu errado" description="Vamos tentar de novo?" />);
    expect(StyleSheet.flatten(screen.getByText('Algo deu errado').props.style).color).toBe(colors.light.ink);
    expect(StyleSheet.flatten(screen.getByText('Vamos tentar de novo?').props.style).color).not.toBe(colors.light.error);
  });
});
