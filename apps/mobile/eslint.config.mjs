// https://docs.expo.dev/guides/using-eslint/
import { defineConfig } from 'eslint/config';
import expoConfig from 'eslint-config-expo/flat.js';
// Relative path on purpose: config files have no alias.
import { mobileLayer } from '../../eslint.layers.mjs';

export default defineConfig([
  expoConfig,
  ...mobileLayer(),
  {
    ignores: ['dist/*'],
  },
]);
