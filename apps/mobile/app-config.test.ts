import { describe, expect, it } from '@jest/globals';
import { colors } from '@hackathon/tokens';

import appJson from './app.json';

// app.json cannot import the tokens, so its colors are written out; this test keeps them equal to
// the page color of the Pergaminho theme.
const page = colors.light['surface-page'];

describe('app.json colors', () => {
  it('paints the splash with the Pergaminho page color', () => {
    const splash = appJson.expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen');
    const options = Array.isArray(splash) ? splash[1] : undefined;
    expect(typeof options === 'object' ? options.backgroundColor.toLowerCase() : undefined).toBe(page);
  });

  it('paints the Android adaptive icon background with the Pergaminho page color', () => {
    expect(appJson.expo.android.adaptiveIcon.backgroundColor.toLowerCase()).toBe(page);
  });
});
