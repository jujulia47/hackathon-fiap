import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { colors, size } from '@hackathon/tokens';
import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { BUTTON_VARIANTS, Button } from '@/components/ui/button';
import { freezeClock } from '@/testing/freeze-clock';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const styleOf = (element: ReturnType<typeof screen.getByRole>) => StyleSheet.flatten(element.props.style);

describe('Button', () => {
  it('has the 6 variants of the Design System', () => {
    expect([...BUTTON_VARIANTS]).toEqual(['primary', 'forest', 'secondary', 'ghost', 'help', 'danger']);
  });

  it.each(BUTTON_VARIANTS)('%s: a button named by its text, at least 48 tall and wide', async (variant) => {
    await renderWithTheme(<Button variant={variant}>Começar</Button>);
    const button = screen.getByRole('button', { name: 'Começar' });
    expect(styleOf(button)).toMatchObject({ minHeight: size['tap-target'], minWidth: size['tap-target'] });
  });

  it('lg is 56 tall', async () => {
    await renderWithTheme(<Button size="lg">Concluir</Button>);
    expect(styleOf(screen.getByRole('button', { name: 'Concluir' })).minHeight).toBe(56);
  });

  it('calls onPress', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button onPress={onPress}>Salvar</Button>);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('disabled: surface-sunken background, ink-muted text, line border, and presses ignored', async () => {
    const onPress = jest.fn();
    await renderWithTheme(
      <Button variant="primary" disabled onPress={onPress}>
        Salvar
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Salvar' });
    expect(button).toBeDisabled();
    expect(styleOf(button)).toMatchObject({
      backgroundColor: colors.light['surface-sunken'],
      borderColor: colors.light.line,
    });
    expect(StyleSheet.flatten(screen.getByText('Salvar').props.style).color).toBe(colors.light['ink-muted']);
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('loading: busy, named by the gerund, spinner shown, presses ignored', async () => {
    // The spinner's loop is frozen: the state is checked as soon as it renders (the turn: spinner.test).
    freezeClock();
    const onPress = jest.fn();
    await renderWithTheme(
      <Button loading loadingText="Salvando…" onPress={onPress}>
        Salvar
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Salvando…' });
    expect(button).toBeBusy();
    expect(screen.getByTestId('spinner', { includeHiddenElements: true })).toBeOnTheScreen();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('a button that can load keeps both texts laid out (the inactive one with height 0), so its size never changes', async () => {
    await renderWithTheme(<Button loadingText="Salvando…">Salvar</Button>);
    expect(screen.getByText('Salvar')).toBeOnTheScreen();
    expect(screen.getByText('Salvando…')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeOnTheScreen();
  });

  it('a button that never loads does not reserve the loading width', async () => {
    await renderWithTheme(<Button>Começar</Button>);
    expect(screen.queryByText('Carregando…')).toBeNull();
  });

  it('pressed: moves down 1px (not only a color change)', async () => {
    await renderWithTheme(
      <>
        <Button>Começar</Button>
        <Button testOnly_pressed>Concluir</Button>
      </>,
    );
    expect(styleOf(screen.getByRole('button', { name: 'Começar' })).transform).toEqual([{ translateY: 0 }]);
    const pressed = styleOf(screen.getByRole('button', { name: 'Concluir' }));
    expect(pressed.transform).toEqual([{ translateY: 1 }]);
    expect(pressed.backgroundColor).toBe(colors.light['primary-ink']);
  });

  it('ghost, the loose link, is never underlined, released or pressed; help never uses the error color', async () => {
    await renderWithTheme(
      <>
        <Button variant="ghost">Ver a semana</Button>
        <Button variant="ghost" testOnly_pressed>
          Sair (teste)
        </Button>
        <Button variant="help">Pedir ajuda</Button>
      </>,
    );
    expect(StyleSheet.flatten(screen.getByText('Ver a semana').props.style).textDecorationLine).toBeUndefined();
    const ghost = screen.getByRole('button', { name: 'Ver a semana' });
    expect(styleOf(ghost).backgroundColor).toBe('transparent');
    expect(styleOf(ghost).minHeight).toBe(size['tap-target']);
    // Pressed: only the background changes (and the 1px move); the text stays without underline.
    expect(styleOf(screen.getByRole('button', { name: 'Sair (teste)' })).backgroundColor).toBe(colors.light['surface-sunken']);
    expect(StyleSheet.flatten(screen.getByText('Sair (teste)').props.style).textDecorationLine).toBeUndefined();
    const help = styleOf(screen.getByRole('button', { name: 'Pedir ajuda' }));
    expect(help.backgroundColor).toBe(colors.light['dusk-surface']);
    expect(help.borderColor).not.toBe(colors.light.error);
  });

  it('uses the dark colors in the dark theme', async () => {
    await renderWithTheme(<Button>Começar</Button>, { theme: 'dark' });
    expect(styleOf(screen.getByRole('button', { name: 'Começar' })).backgroundColor).toBe(colors.dark.primary);
  });

  describe('centered text (B3-9: "Parar" and "Pausar o tempo" sat off center)', () => {
    /** The two rows inside the button: the normal content and the reserved loading content. */
    const rows = () => screen.getByTestId('button-content', { includeHiddenElements: true }).children as unknown as {
      props: { style: unknown };
    }[];

    it('with a reserved loading text, both rows center their content, so the shorter one is not left at the start', async () => {
      await renderWithTheme(
        <Button block size="lg" loadingText="Parando…">
          Parar
        </Button>,
      );
      expect(rows()).toHaveLength(2);
      for (const row of rows()) {
        expect(StyleSheet.flatten(row.props.style as never)).toMatchObject({ flexDirection: 'row', justifyContent: 'center' });
      }
      expect(styleOf(screen.getByRole('button', { name: 'Parar' }))).toMatchObject({ alignSelf: 'stretch', alignItems: 'center' });
    });

    it('without an icon or loading text, the single row is centered too', async () => {
      await renderWithTheme(<Button>Ok</Button>);
      expect(rows()).toHaveLength(1);
      expect(StyleSheet.flatten(rows()[0]!.props.style as never)).toMatchObject({ justifyContent: 'center' });
    });

    it('not block: at the start by default (a column that stretches does not stretch it)', async () => {
      await renderWithTheme(<Button variant="ghost">Voltar</Button>);
      expect(styleOf(screen.getByRole('button', { name: 'Voltar' })).alignSelf).toBe('flex-start');
    });

    it('align="center": centered in its column (the parent\'s alignItems does not win over alignSelf)', async () => {
      await renderWithTheme(
        <Button variant="ghost" align="center" icon="pause">
          Pausar o tempo
        </Button>,
      );
      expect(styleOf(screen.getByRole('button', { name: 'Pausar o tempo' })).alignSelf).toBe('center');
    });
  });
});
