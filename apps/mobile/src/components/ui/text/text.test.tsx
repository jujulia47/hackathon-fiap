import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { defaultPreferences, resolvePreferences, type ResolvedPreferences } from '@hackathon/core';
import { colors } from '@hackathon/tokens';
import { render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/text';
import { ThemeProvider } from '@/theme/theme-provider';

function preferences(overrides: Partial<ResolvedPreferences> = {}): ResolvedPreferences {
  const base = resolvePreferences(defaultPreferences('child'), {
    systemReducedMotion: false,
    now: new Date('2026-12-22T13:00:00Z'),
    timeZone: 'America/Sao_Paulo',
    mode: 'child',
  });
  return { ...base, ...overrides };
}

async function renderText(element: React.ReactElement, overrides: Partial<ResolvedPreferences> = {}) {
  await render(<ThemeProvider preferences={preferences(overrides)}>{element}</ThemeProvider>);
}

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});

afterEach(() => {
  jest.restoreAllMocks();
});

function styleOf(text: string) {
  return StyleSheet.flatten(screen.getByText(text).props.style);
}

describe('Text', () => {
  it('multiplies the token size by the app scale (level 4 = 1.5)', async () => {
    await renderText(<Text variant="body">Olá</Text>, { fontScale: 4 });
    expect(styleOf('Olá')).toMatchObject({ fontSize: 24, lineHeight: 36 });
  });

  it('keeps the token size at the default level and shrinks at level 1', async () => {
    await renderText(<Text variant="title-xl">Título</Text>);
    expect(styleOf('Título')).toMatchObject({ fontSize: 40, lineHeight: 44 });
    await renderText(<Text variant="caption">Nota</Text>, { fontScale: 1 });
    expect(styleOf('Nota')).toMatchObject({ fontSize: 13 * 0.875, lineHeight: 18 * 0.875 });
  });

  it('lets the system scale add on top: font scaling on, with no cap', async () => {
    await renderText(<Text>Texto</Text>);
    const text = screen.getByText('Texto');
    expect(text.props.allowFontScaling).toBe(true);
    expect(text.props.maxFontSizeMultiplier).toBeUndefined();
  });

  it.each(['title-xl', 'title-lg', 'title-md'] as const)('marks %s as a header', async (variant) => {
    await renderText(<Text variant={variant}>Boas-vindas</Text>);
    expect(screen.getByRole('header', { name: 'Boas-vindas' })).toBeOnTheScreen();
  });

  it.each(['body-lg', 'body', 'label', 'caption'] as const)('does not mark %s as a header', async (variant) => {
    await renderText(<Text variant={variant}>Corpo</Text>);
    expect(screen.queryByRole('header')).not.toBeOnTheScreen();
  });

  it('paints the color token of the effective theme', async () => {
    await renderText(<Text color="ink-muted">Cor</Text>, { theme: 'dark' });
    expect(styleOf('Cor').color).toBe(colors.dark['ink-muted']);
  });

  it('uses Fraunces in titles, Atkinson in text and OpenDyslexic in both in the dyslexia mode', async () => {
    await renderText(
      <>
        <Text variant="title-lg">A</Text>
        <Text variant="body">B</Text>
        <Text variant="label">C</Text>
      </>,
    );
    expect(styleOf('A').fontFamily).toBe('Fraunces_500Medium');
    expect(styleOf('B').fontFamily).toBe('AtkinsonHyperlegible_400Regular');
    expect(styleOf('C').fontFamily).toBe('AtkinsonHyperlegible_700Bold');

    await renderText(
      <>
        <Text variant="title-lg">D</Text>
        <Text variant="label">E</Text>
      </>,
      { fontFamily: 'dyslexia' },
    );
    expect(styleOf('D').fontFamily).toBe('OpenDyslexic-Regular');
    expect(styleOf('E').fontFamily).toBe('OpenDyslexic-Bold');
  });
});
