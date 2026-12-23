import { describe, expect, it } from '@jest/globals';
import { APP_LINK_SCHEME } from '@hackathon/core';
import { colors } from '@hackathon/tokens';

import appJson from './app.json';

// app.json cannot import the tokens, so its colors are written out; this test keeps them equal to
// the page color of the Pergaminho theme.
const page = colors.light['surface-page'];

describe('app.json colors', () => {
  it('paints the splash with the Pergaminho page color', () => {
    const splash = appJson.expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen');
    const options = Array.isArray(splash) ? splash[1] : undefined;
    expect(typeof options === 'object' && 'backgroundColor' in options ? options.backgroundColor.toLowerCase() : undefined).toBe(page);
  });

  it('paints the Android adaptive icon background with the Pergaminho page color', () => {
    expect(appJson.expo.android.adaptiveIcon.backgroundColor.toLowerCase()).toBe(page);
  });
});

describe('app.json scheme', () => {
  // The web builds the pairing QR link (hackathonfiap://pair?code=…) with the core's constant.
  it('is the scheme of the links the core builds', () => {
    expect(appJson.expo.scheme).toBe(APP_LINK_SCHEME);
  });
});
