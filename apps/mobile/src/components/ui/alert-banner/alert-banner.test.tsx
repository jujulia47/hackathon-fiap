import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { colors } from '@hackathon/tokens';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native';

import { AlertBanner } from '@/components/ui/alert-banner';
import { freezeClock } from '@/testing/freeze-clock';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const liveRegionOf = (text: string) => {
  let node = screen.getByLabelText(text, { exact: false }).parent;
  while (node && node.props.accessibilityLiveRegion === undefined) node = node.parent;
  return node?.props.accessibilityLiveRegion;
};

describe('AlertBanner', () => {
  it('info: polite live region, read with the kind of notice', async () => {
    await renderWithTheme(<AlertBanner tone="info" message="A família ganhou um novo responsável." />);
    expect(screen.getByLabelText('Aviso: A família ganhou um novo responsável.')).toBeOnTheScreen();
    expect(liveRegionOf('A família ganhou')).toBe('polite');
  });

  it('success: polite, on the forest surface', async () => {
    await renderWithTheme(<AlertBanner tone="success" message="Preferências salvas." />);
    expect(liveRegionOf('Preferências salvas')).toBe('polite');
  });

  it('error: assertive and the alert role', async () => {
    await renderWithTheme(<AlertBanner tone="error" message="Sem conexão. Confira a internet." />);
    expect(screen.getByRole('alert')).toHaveAccessibleName('Erro: Sem conexão. Confira a internet.');
    expect(liveRegionOf('Sem conexão')).toBe('assertive');
  });

  it('error stays on the screen: it never leaves on its own', async () => {
    freezeClock();
    await renderWithTheme(<AlertBanner tone="error" message="Não salvou. Tente de novo." />);
    await act(() => jest.advanceTimersByTime(10 * 60_000));
    expect(screen.getByRole('alert')).toBeOnTheScreen();
  });

  it('action and close', async () => {
    const onPress = jest.fn();
    const onDismiss = jest.fn();
    await renderWithTheme(
      <AlertBanner tone="help" message="Luísa pediu ajuda." action={{ label: 'Ver pedido', onPress }} onDismiss={onDismiss} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Ver pedido' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));
    expect(onPress).toHaveBeenCalled();
    expect(onDismiss).toHaveBeenCalled();
  });

  it('help never uses the error colors', async () => {
    await renderWithTheme(<AlertBanner tone="help" message="Luísa pediu ajuda." />);
    const color = StyleSheet.flatten(screen.getByText('Luísa pediu ajuda.', { includeHiddenElements: true }).props.style).color;
    expect(color).toBe(colors.light['dusk-ink']);
  });

  it('on iOS it announces itself; the error interrupts', async () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {});
    try {
      await renderWithTheme(<AlertBanner tone="error" message="Não salvou." />);
      expect(announce).toHaveBeenCalledWith('Erro: Não salvou.', { queue: false });
    } finally {
      Object.defineProperty(Platform, 'OS', { value: original, configurable: true });
    }
  });

  it('moves the screen reader focus to the message only when asked', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
    await renderWithTheme(<AlertBanner tone="info" message="Sem foco." />);
    expect(focus).not.toHaveBeenCalled();
    screen.unmount();
    await renderWithTheme(<AlertBanner tone="error" message="Código inválido." focusOnMount />);
    expect(focus).toHaveBeenCalledWith(expect.anything(), 'focus');
  });
});

