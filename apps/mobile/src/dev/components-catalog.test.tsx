import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { colors } from '@hackathon/tokens';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ComponentsCatalog } from '@/dev/components-catalog';
import { devMessages } from '@/messages/dev.pt-BR';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ComponentsCatalog', () => {
  it('shows every section and switches theme and text size', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    await render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
        <ComponentsCatalog />
      </SafeAreaProvider>,
    );
    for (const title of Object.values(devMessages.sections)) {
      expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    }

    await fireEvent.press(screen.getByRole('button', { name: devMessages.themeNames['contrast-dark'] }));
    const title = screen.getByRole('header', { name: devMessages.catalogTitle });
    expect(StyleSheet.flatten(title.props.style).color).toBe(colors['contrast-dark'].ink);

    await fireEvent.press(screen.getByRole('button', { name: devMessages.fontScaleLevel(4) }));
    expect(StyleSheet.flatten(screen.getByRole('header', { name: devMessages.catalogTitle }).props.style).fontSize).toBe(60);
  });
});
