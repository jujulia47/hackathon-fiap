// Renders routes of the app (expo-router's mock file system) inside the app's providers, with fake
// repositories and the test theme.
import { jest } from '@jest/globals';
import { renderRouter, type MockContextConfig } from 'expo-router/testing-library';
import type { ResolvedPreferences } from '@hackathon/core';
import type { ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';

import type { Repositories } from '@/lib/repositories/repositories';
import { AppProviders } from '@/lib/store';
import { testPreferences } from '@/testing/render-with-theme';
import { ThemeProvider } from '@/theme/theme-provider';

export async function renderApp(
  routes: MockContextConfig,
  repositories: Repositories,
  initialUrl = '/',
  preferenceOverrides: Partial<ResolvedPreferences> = {},
) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  const preferences = testPreferences(preferenceOverrides);
  return renderRouter(routes, {
    initialUrl,
    wrapper: ({ children }: { children: ReactNode }) => (
      <AppProviders getRepositories={() => repositories}>
        <ThemeProvider preferences={preferences}>{children}</ThemeProvider>
      </AppProviders>
    ),
  });
}
