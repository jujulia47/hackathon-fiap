import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ConfigErrorScreen } from '@/features/entry/components/config-error-screen';
import { useSessionAutoRefresh } from '@/lib/auth/use-session-auto-refresh';
import { hasSupabaseSettings } from '@/lib/env';
import { setUpReminders } from '@/lib/reminders/notifications';
import { getSupabaseRepositories } from '@/lib/repositories/supabase-repositories';
import { AppProviders } from '@/lib/store';
import { FONT_ASSETS } from '@/theme/fonts';
import { AppThemeProvider } from '@/theme/app-theme-provider';
import { SessionThemeProvider } from '@/theme/session-theme-provider';
import { useTheme } from '@/theme/theme-provider';

// The splash stays until the fonts load, so no text shows in the wrong font first.
SplashScreen.preventAutoHideAsync().catch(() => {
  // Already hidden (fast refresh): nothing to keep.
});

// The reminders' Android channel and how they show with the app open (focus mode hides them).
setUpReminders();

function ThemedStack() {
  const theme = useTheme();
  useSessionAutoRefresh();
  const darkBackground = theme.theme === 'dark' || theme.theme === 'contrast-dark';
  return (
    <>
      <StatusBar style={darkBackground ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors['surface-page'] },
          animation: theme.reducedMotion ? 'none' : 'default',
        }}
      />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(FONT_ASSETS);
  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // A font that fails to load falls back to the system font instead of keeping the splash forever.
  if (!ready) return null;

  // A build without the Supabase settings: a clear message instead of a crash. The repositories (and
  // the session's auto refresh, which would throw in an effect) are never created.
  if (!hasSupabaseSettings()) {
    return (
      <SafeAreaProvider>
        <AppThemeProvider>
          <ConfigErrorScreen />
        </AppThemeProvider>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <AppProviders getRepositories={getSupabaseRepositories}>
        <SessionThemeProvider>
          <ThemedStack />
        </SessionThemeProvider>
      </AppProviders>
    </SafeAreaProvider>
  );
}
