import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import RootLayout from '@/app/_layout';
import { hasSupabaseSettings } from '@/lib/env';
import { getSupabaseRepositories } from '@/lib/repositories/supabase-repositories';
import { messages } from '@/messages/pt-BR';

// SafeAreaProvider waits for the native insets before rendering anything; the library's mock has them.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- the library's own jest mock.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('@/lib/repositories/supabase-repositories', () => ({ getSupabaseRepositories: jest.fn() }));

const NAMES = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'] as const;
const original = NAMES.map((name) => process.env[name]);

// Changed in place: under jest, the Expo preset reads the process.env object captured at load time.
beforeEach(() => {
  NAMES.forEach((name) => delete process.env[name]);
});
afterEach(() => {
  NAMES.forEach((name, index) => {
    if (original[index] === undefined) delete process.env[name];
    else process.env[name] = original[index];
  });
});

describe('a build without the Supabase settings', () => {
  it('opens on a clear message instead of crashing, and never creates the repositories', async () => {
    expect(hasSupabaseSettings()).toBe(false);
    await render(<RootLayout />);
    expect(await screen.findByText(messages.start.configError)).toBeOnTheScreen();
    expect(screen.getByText(messages.start.configErrorDescription)).toBeOnTheScreen();
    expect(getSupabaseRepositories).not.toHaveBeenCalled();
  });
});
