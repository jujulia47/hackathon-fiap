import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { size } from '@hackathon/tokens';
import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { IconButton } from '@/components/ui/icon-button';
import { freezeClock } from '@/testing/freeze-clock';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('IconButton', () => {
  it('is a 48×48 button named by its label, with the icon hidden', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<IconButton icon="close" accessibilityLabel="Fechar" onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Fechar' });
    expect(StyleSheet.flatten(button.props.style)).toMatchObject({
      width: size['tap-target'],
      height: size['tap-target'],
      // The icon or the spinner (same side) sits in the middle: nothing else is laid out beside it.
      alignItems: 'center',
      justifyContent: 'center',
    });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('needs a label in its type', () => {
    // @ts-expect-error accessibilityLabel is required.
    const element = <IconButton icon="close" />;
    expect(element).toBeTruthy();
  });

  it('disabled and loading ignore presses; loading is busy', async () => {
    // The spinner's loop is frozen: the state is checked as soon as it renders (the turn: spinner.test).
    freezeClock();
    const onPress = jest.fn();
    await renderWithTheme(
      <>
        <IconButton icon="play" accessibilityLabel="Começar" disabled onPress={onPress} />
        <IconButton icon="listen" accessibilityLabel="Ouvir a tarefa" loading onPress={onPress} />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Começar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Ouvir a tarefa' })).toBeBusy();
    await fireEvent.press(screen.getByRole('button', { name: 'Começar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ouvir a tarefa' }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('round is a pill; pressed moves down 1px', async () => {
    await renderWithTheme(<IconButton icon="listen" accessibilityLabel="Ouvir" variant="round" testOnly_pressed />);
    const style = StyleSheet.flatten(screen.getByRole('button', { name: 'Ouvir' }).props.style);
    expect(style.borderRadius).toBe(999);
    expect(style.transform).toEqual([{ translateY: 1 }]);
  });
});
