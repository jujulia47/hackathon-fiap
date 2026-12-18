import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
// Relative path on purpose: config files have no alias.
import { infrastructureLayer } from '../../eslint.layers.mjs';

export default defineConfig([...tseslint.configs.recommended, ...infrastructureLayer()]);
