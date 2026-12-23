import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { screen as rnScreen } from '@testing-library/react-native';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AccessibilityInfo, Text } from 'react-native';

import WelcomeScreen from '@/app/(entry)/welcome';
import { devMessages } from '@/messages/dev.pt-BR';
import { renderWithTheme, testPreferences } from '@/testing/render-with-theme';
import { ThemeProvider } from '@/theme/theme-provider';

const globals = globalThis as unknown as { __DEV__: boolean };

afterEach(() => {
  globals.__DEV__ = true;
  jest.restoreAllMocks();
});

function ThemedWelcome() {
  return (
    <ThemeProvider preferences={testPreferences()}>
      <WelcomeScreen />
    </ThemeProvider>
  );
}

describe('Welcome screen: link to the components catalog', () => {
  it('in development, a link that opens /components', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    await renderRouter({ index: ThemedWelcome, components: () => <Text>catálogo aberto</Text> }, { initialUrl: '/' });

    const link = screen.getByRole('link', { name: devMessages.catalogLink });
    await fireEvent.press(link);
    expect(screen).toHavePathname('/components');
  });

  it('outside development (__DEV__ false, as in the production bundle), no link', async () => {
    globals.__DEV__ = false;
    await renderWithTheme(<WelcomeScreen />);
    expect(rnScreen.queryByRole('link')).toBeNull();
    expect(rnScreen.queryByText(devMessages.catalogLink)).toBeNull();
  });
});
