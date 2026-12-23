import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { defaultPreferences, resolvePreferences, type ResolvedPreferences } from '@hackathon/core';
import { colors, durations } from '@hackathon/tokens';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';

import { AppThemeProvider } from '@/theme/app-theme-provider';
import { ThemeProvider, useReducedMotion, useTheme } from '@/theme/theme-provider';

const SAO_PAULO = 'America/Sao_Paulo';

/** A moment at hour:minute in São Paulo (UTC-3). */
function inSaoPaulo(hour: number, minute = 0): Date {
  return new Date(Date.UTC(2026, 11, 22, hour + 3, minute));
}

function resolved(overrides: Partial<ResolvedPreferences> = {}): ResolvedPreferences {
  const base = resolvePreferences(defaultPreferences('child'), {
    systemReducedMotion: false,
    now: inSaoPaulo(10),
    timeZone: SAO_PAULO,
    mode: 'child',
  });
  return { ...base, ...overrides };
}

type ReduceMotionListener = (enabled: boolean) => void;

function mockSystemReducedMotion(initial: boolean) {
  let listener: ReduceMotionListener = () => {};
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(initial);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_event, handler) => {
    listener = handler as ReduceMotionListener;
    return { remove: jest.fn() } as unknown as ReturnType<typeof AccessibilityInfo.addEventListener>;
  });
  return { change: (enabled: boolean) => listener(enabled) };
}

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('AppThemeProvider: effective theme by the period of the day', () => {
  function wrapper({ children }: { children: ReactNode }) {
    return <AppThemeProvider timeZone={SAO_PAULO}>{children}</AppThemeProvider>;
  }

  it('is light in the afternoon and dark at night with the auto theme', async () => {
    mockSystemReducedMotion(false);
    jest.useFakeTimers({ now: inSaoPaulo(15) });
    const afternoon = await renderHook(() => useTheme(), { wrapper });
    expect(afternoon.result.current).toMatchObject({ theme: 'light', period: 'afternoon', periodTint: 'afternoon' });
    expect(afternoon.result.current.colors).toBe(colors.light);
    await afternoon.unmount();

    jest.setSystemTime(inSaoPaulo(21));
    const night = await renderHook(() => useTheme(), { wrapper });
    expect(night.result.current).toMatchObject({ theme: 'dark', period: 'night' });
    expect(night.result.current.colors).toBe(colors.dark);
  });

  it('turns dark at 19h while the app stays open', async () => {
    mockSystemReducedMotion(false);
    jest.useFakeTimers({ now: inSaoPaulo(18, 59) });
    const { result } = await renderHook(() => useTheme(), { wrapper });
    expect(result.current.theme).toBe('light');

    await act(() => jest.advanceTimersByTime(60_000));
    expect(result.current).toMatchObject({ theme: 'dark', period: 'night' });
  });

  it('keeps a fixed theme at night, with the period still night', async () => {
    mockSystemReducedMotion(false);
    jest.useFakeTimers({ now: inSaoPaulo(21) });
    const saved = { ...defaultPreferences('child'), theme: 'light' as const };
    const { result } = await renderHook(() => useTheme(), {
      wrapper: ({ children }) => (
        <AppThemeProvider saved={saved} timeZone={SAO_PAULO}>
          {children}
        </AppThemeProvider>
      ),
    });
    expect(result.current).toMatchObject({ theme: 'light', themeSource: 'fixed', period: 'night' });
  });
});

describe('AppThemeProvider: explicit instant', () => {
  it('resolves with the given now, not the clock, and keeps it as time passes', async () => {
    mockSystemReducedMotion(false);
    jest.useFakeTimers({ now: inSaoPaulo(15) });
    const { result } = await renderHook(() => useTheme(), {
      wrapper: ({ children }) => (
        <AppThemeProvider timeZone={SAO_PAULO} now={inSaoPaulo(21)}>
          {children}
        </AppThemeProvider>
      ),
    });
    expect(result.current).toMatchObject({ theme: 'dark', period: 'night' });

    await act(() => jest.advanceTimersByTime(60_000));
    expect(result.current).toMatchObject({ theme: 'dark', period: 'night' });
  });
});

describe('ThemeProvider: reduced motion', () => {
  function wrapperWith(preferences: ResolvedPreferences) {
    return function Wrapper({ children }: { children: ReactNode }) {
      return <ThemeProvider preferences={preferences}>{children}</ThemeProvider>;
    };
  }

  it('follows the system setting, including a change while the app runs', async () => {
    const system = mockSystemReducedMotion(true);
    const { result } = await renderHook(() => ({ reduced: useReducedMotion(), theme: useTheme() }), {
      wrapper: wrapperWith(resolved()),
    });
    await waitFor(() => expect(result.current.reduced).toBe(true));
    expect(result.current.theme.durations).toEqual({
      'duration-fast': 0,
      'duration-base': 0,
      'duration-ambient': 0,
      'duration-spinner': 0,
      'duration-shimmer': 0,
    });

    await act(() => system.change(false));
    expect(result.current.reduced).toBe(false);
    expect(result.current.theme.durations).toBe(durations);
  });

  it('is reduced by the preference even when the system does not ask', async () => {
    mockSystemReducedMotion(false);
    const { result } = await renderHook(() => useReducedMotion(), {
      wrapper: wrapperWith(resolved({ reducedMotion: true })),
    });
    expect(result.current).toBe(true);
  });

  it('exposes the scale factor of the tokens and the flags', async () => {
    mockSystemReducedMotion(false);
    const { result } = await renderHook(() => useTheme(), {
      wrapper: wrapperWith(resolved({ fontScale: 4, fontFamily: 'dyslexia', sounds: false })),
    });
    expect(result.current).toMatchObject({ fontScaleFactor: 1.5, fontFamily: 'dyslexia', sounds: false });
  });
});
