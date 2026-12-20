import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import storybook from "eslint-plugin-storybook";
// Relative path on purpose: config files have no alias.
import { webLayer } from "../../eslint.layers.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...webLayer(),
  ...storybook.configs["flat/recommended"],
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Storybook build output.
    "storybook-static/**",
  ]),
]);

export default eslintConfig;
