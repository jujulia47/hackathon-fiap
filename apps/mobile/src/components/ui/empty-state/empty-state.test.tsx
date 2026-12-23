import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('EmptyState', () => {
  it('title as a header, the text and one action', async () => {
    const onPress = jest.fn();
    await renderWithTheme(
      <EmptyState
        icon="map"
        title="Seu mapa começa aqui"
        description="As tarefas de hoje vão aparecer nesta lista."
        action={<Button onPress={onPress}>Ver a semana</Button>}
      />,
    );
    expect(screen.getByRole('header', { name: 'Seu mapa começa aqui' })).toBeOnTheScreen();
    expect(screen.getByText('As tarefas de hoje vão aparecer nesta lista.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver a semana' }));
    expect(onPress).toHaveBeenCalled();
  });
});
