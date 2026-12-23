import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { borderWidth, colors } from '@hackathon/tokens';
import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { TextField } from '@/components/ui/text-field';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

const inputStyle = (label: string) => StyleSheet.flatten(screen.getByLabelText(label).props.style);

describe('TextField', () => {
  it('has a visible label that names the input, and the hint as its hint', async () => {
    const onChangeText = jest.fn();
    await renderWithTheme(<TextField label="Nome" hint="Como aparece para a família" onChangeText={onChangeText} />);
    expect(screen.getByText('Nome')).toBeOnTheScreen();
    const input = screen.getByLabelText('Nome');
    expect(input.props.accessibilityHint).toBe('Como aparece para a família');
    await fireEvent.changeText(input, 'Luísa');
    expect(onChangeText).toHaveBeenCalledWith('Luísa');
  });

  it('error: 2px error border, alert icon and text, and the error read first', async () => {
    await renderWithTheme(<TextField label="Senha" hint="Pelo menos 8 caracteres" error="Use pelo menos 8 caracteres" />);
    expect(inputStyle('Senha')).toMatchObject({ borderWidth: borderWidth['border-thick'], borderColor: colors.light.error });
    expect(screen.getByText('Use pelo menos 8 caracteres')).toBeOnTheScreen();
    expect(screen.getByLabelText('Senha').props.accessibilityHint).toBe(
      'Erro: Use pelo menos 8 caracteres. Pelo menos 8 caracteres',
    );
  });

  it('success shows a check and forest text', async () => {
    await renderWithTheme(<TextField label="Código da família" success="Código válido" />);
    expect(StyleSheet.flatten(screen.getByText('Código válido').props.style).color).toBe(colors.light.forest);
  });

  it('optional: "(opcional)" in ink-muted, also in the name; required has no asterisk', async () => {
    await renderWithTheme(<TextField label="Apelido" optional />);
    expect(screen.getByLabelText('Apelido (opcional)')).toBeOnTheScreen();
    expect(screen.queryByText(/\*/)).toBeNull();
  });

  it('disabled: surface-sunken background and not editable', async () => {
    await renderWithTheme(<TextField label="E-mail" disabled />);
    expect(screen.getByLabelText('E-mail').props.editable).toBe(false);
    expect(inputStyle('E-mail').backgroundColor).toBe(colors.light['surface-sunken']);
  });

  it('focus draws a 2px focus border', async () => {
    await renderWithTheme(<TextField label="Nome" />);
    await fireEvent(screen.getByLabelText('Nome'), 'focus');
    expect(inputStyle('Nome')).toMatchObject({ borderWidth: borderWidth['border-thick'], borderColor: colors.light.focus });
  });

  it('text scales with the app (level 4 = 1.5) and keeps system scaling', async () => {
    await renderWithTheme(<TextField label="Nome" />, { fontScale: 4 });
    expect(inputStyle('Nome').fontSize).toBe(24);
    expect(screen.getByLabelText('Nome').props.allowFontScaling).toBe(true);
  });
});
