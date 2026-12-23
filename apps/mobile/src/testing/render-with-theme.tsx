// Test helper: renders inside a ThemeProvider with resolved preferences, and fakes the system's
// "reduce motion" setting (AccessibilityInfo has no value under jest).
import { jest } from '@jest/globals';
import { defaultPreferences, resolvePreferences, type ResolvedPreferences } from '@hackathon/core';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { AccessibilityInfo } from 'react-native';

import { TEST_NOW } from '@/testing/freeze-clock';
import { ThemeProvider } from '@/theme/theme-provider';

export function testPreferences(overrides: Partial<ResolvedPreferences> = {}): ResolvedPreferences {
  const base = resolvePreferences(defaultPreferences('child'), {
    systemReducedMotion: false,
    now: TEST_NOW,
    timeZone: 'America/Sao_Paulo',
    mode: 'child',
  });
  return { ...base, ...overrides };
}

export async function renderWithTheme(
  element: ReactElement,
  { systemReducedMotion = false, ...overrides }: Partial<ResolvedPreferences> & { systemReducedMotion?: boolean } = {},
) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(systemReducedMotion);
  const preferences = testPreferences(overrides);
  return render(element, {
    wrapper: ({ children }) => <ThemeProvider preferences={preferences}>{children}</ThemeProvider>,
  });
}
