import { afterEach, describe, expect, it } from '@jest/globals';

import { hasSupabaseSettings, supabaseSettings } from '@/lib/env';

const NAMES = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'] as const;
const original = NAMES.map((name) => process.env[name]);

// Changed in place: under jest, the Expo preset reads the process.env object captured at load time.
afterEach(() => {
  NAMES.forEach((name, index) => {
    if (original[index] === undefined) delete process.env[name];
    else process.env[name] = original[index];
  });
});

const setEnv = (url: string | undefined, key: string | undefined) => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = url;
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = key;
};

describe('supabaseSettings', () => {
  it('reads the two public values', () => {
    setEnv('https://example.supabase.co', 'sb_publishable_example');
    expect(supabaseSettings()).toEqual({ url: 'https://example.supabase.co', key: 'sb_publishable_example' });
  });

  it('refuses missing values and the placeholders of eas.json, with a clear message', () => {
    setEnv('', '');
    expect(() => supabaseSettings()).toThrow(/\.env\.example/);
    setEnv('PREENCHER_URL_DO_PROJETO_SUPABASE', 'PREENCHER_PUBLISHABLE_KEY');
    expect(() => supabaseSettings()).toThrow(/EXPO_PUBLIC_SUPABASE_URL/);
    setEnv('https://example.supabase.co', 'PREENCHER_PUBLISHABLE_KEY');
    expect(() => supabaseSettings()).toThrow();
  });

  it('hasSupabaseSettings says whether the root can open the app, without throwing', () => {
    setEnv('https://example.supabase.co', 'sb_publishable_example');
    expect(hasSupabaseSettings()).toBe(true);
    setEnv('', '');
    expect(hasSupabaseSettings()).toBe(false);
  });
});
