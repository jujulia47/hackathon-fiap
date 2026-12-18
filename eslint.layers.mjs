// Layer boundaries for the monorepo, shared by every eslint.config.
// Each layer function returns flat config objects that turn on no-restricted-imports
// for that layer's source files. Config files themselves are not restricted.
//
// Only static imports and re-exports are checked: require() and import() are not.

/** Packages the core may import besides its own code. Add here only after the team approves. */
export const CORE_ALLOWED_PACKAGES = [];

/** Extra packages allowed only in core test files. */
const CORE_TEST_PACKAGES = ['vitest'];

const SOURCE_FILES = '**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}';
const TEST_FILES = '**/*.test.{ts,tsx}';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

const climbingImports = {
  regex: '^(\\.\\./){2,}',
  message: 'Do not climb two or more folders with ../../. Use an alias (@/...) or the package name.',
};

const supabaseImports = {
  regex: '^@supabase/',
  message: 'Apps do not import Supabase directly. Use @hackathon/infrastructure.',
};

/** @param {string} message */
const appImports = (message) => ({ regex: '^@hackathon/(web|mobile)(/|$)', message });

/**
 * Core: only its own code. Anything that is not a relative import or an allowed package fails.
 * @param {string[]} allowed
 */
function coreOnlyImports(allowed) {
  const allowedGroup = allowed.length
    ? `(?!(${allowed.map(escapeRegex).join('|')})(/|$))`
    : '';
  return {
    regex: `^(?!\\.\\.?/)${allowedGroup}`,
    message:
      'The core is pure TypeScript and only imports its own code (no React, React Native, Next, Expo, Supabase, other @hackathon packages or apps). A pure library needs approval in CORE_ALLOWED_PACKAGES (eslint.layers.mjs).',
  };
}

/** @param {object[]} patterns */
const restrict = (patterns) => ({ 'no-restricted-imports': ['error', { patterns }] });

/** packages/core */
export function coreLayer({ files = [`src/${SOURCE_FILES}`] } = {}) {
  return [
    {
      name: 'layers/core',
      files,
      rules: restrict([climbingImports, coreOnlyImports(CORE_ALLOWED_PACKAGES)]),
    },
    {
      name: 'layers/core-tests',
      files: [`src/${TEST_FILES}`],
      rules: restrict([
        climbingImports,
        coreOnlyImports([...CORE_ALLOWED_PACKAGES, ...CORE_TEST_PACKAGES]),
      ]),
    },
  ];
}

/** packages/tokens */
export function tokensLayer({ files = [`src/${SOURCE_FILES}`, `scripts/${SOURCE_FILES}`] } = {}) {
  return [
    {
      name: 'layers/tokens',
      files,
      rules: restrict([
        climbingImports,
        {
          // Its own name stays allowed: the tests import the public API.
          regex: '^@hackathon/(?!tokens(/|$))',
          message: 'The tokens package does not import other packages of the monorepo.',
        },
      ]),
    },
  ];
}

/** apps/web */
export function webLayer({ files = [`src/${SOURCE_FILES}`] } = {}) {
  return [
    {
      name: 'layers/web',
      files,
      rules: restrict([
        climbingImports,
        supabaseImports,
        appImports('Apps do not import each other. Move shared code to a package.'),
      ]),
    },
  ];
}

/** apps/mobile */
export function mobileLayer({ files = [`src/${SOURCE_FILES}`] } = {}) {
  return [
    {
      name: 'layers/mobile',
      files,
      rules: restrict([
        climbingImports,
        supabaseImports,
        appImports('Apps do not import each other. Move shared code to a package.'),
      ]),
    },
  ];
}
