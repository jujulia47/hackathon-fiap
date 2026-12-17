// Generates generated/tokens.css (web) and generated/tokens.ts (mobile) from tokens.json.
// Usage:
//   node scripts/build.mjs          writes generated/
//   node scripts/build.mjs --check  exits with 1 when generated/ is out of date
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * @typedef {{ name: string, value: string }} Token
 * @typedef {{ name: string, value: Record<string, string> }} ColorToken
 * @typedef {{ name: string, fontSize: string, lineHeight: string, fontWeight: number }} TextStyle
 * @typedef {{
 *   color: { themes: { id: string, name: string }[], tokens: ColorToken[] },
 *   type: {
 *     families: Record<string, string>,
 *     groups: { name: string, family: string, styles: TextStyle[] }[],
 *   },
 *   spacing: { tokens: Token[] },
 *   radius: { tokens: Token[] },
 *   size: { tokens: Token[] },
 *   fontScale: { tokens: Token[] },
 *   duration: { tokens: Token[] },
 * }} TokensSource
 */

const SOURCE_PATH = fileURLToPath(new URL('../tokens.json', import.meta.url));
const OUTPUT_DIR = fileURLToPath(new URL('../generated', import.meta.url));
const BUILD_COMMAND = 'npm run build --workspace @hackathon/tokens';
const DEFAULT_THEME = 'light';
const REQUIRED_FAMILIES = ['display', 'body', 'dyslexia'];
const TEXT_FAMILIES = ['display', 'body'];
// Tailwind default scales removed from the theme, so utilities only exist for our tokens.
const CLEARED_NAMESPACES = ['color', 'spacing', 'radius', 'text', 'font'];
const HEADER_LINES = [
  'Generated file, do not edit by hand.',
  `Source: packages/tokens/tokens.json. Regenerate with: ${BUILD_COMMAND}`,
];

class TokensError extends Error {}

/** @param {TokensSource} source */
function validate(source) {
  /** @type {string[]} */
  const problems = [];
  const themeIds = source.color.themes.map((theme) => theme.id);
  const textStyles = source.type.groups.flatMap((group) => group.styles);

  /** @type {Record<string, string[]>} */
  const namesByGroup = {
    'color.themes': themeIds,
    'color.tokens': source.color.tokens.map((token) => token.name),
    'type.styles': textStyles.map((style) => style.name),
    'spacing.tokens': source.spacing.tokens.map((token) => token.name),
    'radius.tokens': source.radius.tokens.map((token) => token.name),
    'size.tokens': source.size.tokens.map((token) => token.name),
    'fontScale.tokens': source.fontScale.tokens.map((token) => token.name),
    'duration.tokens': source.duration.tokens.map((token) => token.name),
  };
  for (const [group, names] of Object.entries(namesByGroup)) {
    const duplicates = new Set(names.filter((name, index) => names.indexOf(name) !== index));
    for (const name of duplicates) problems.push(`${group}: duplicate name "${name}"`);
  }

  if (!themeIds.includes(DEFAULT_THEME)) {
    problems.push(`color.themes: missing default theme "${DEFAULT_THEME}"`);
  }
  for (const token of source.color.tokens) {
    const missing = themeIds.filter((id) => !token.value?.[id]?.trim());
    if (missing.length > 0) {
      problems.push(`color.tokens: "${token.name}" has no value for: ${missing.join(', ')}`);
    }
  }

  for (const family of REQUIRED_FAMILIES) {
    if (!source.type.families[family]) problems.push(`type.families: missing "${family}"`);
  }
  for (const group of source.type.groups) {
    if (!TEXT_FAMILIES.includes(group.family)) {
      problems.push(`type.groups: "${group.name}" has unknown family "${group.family}"`);
    }
  }

  if (problems.length > 0) {
    throw new TokensError(`Invalid tokens.json:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  }
}

/**
 * @param {string} value
 * @param {string} name
 */
function parsePx(value, name) {
  const match = /^(\d+(?:\.\d+)?)px$/.exec(value);
  if (!match) throw new TokensError(`Invalid tokens.json:\n  - "${name}" must be in px, got "${value}"`);
  return Number(match[1]);
}

/**
 * Accepts "150ms" or "3s" and always returns milliseconds.
 * @param {string} value
 * @param {string} name
 */
function parseMs(value, name) {
  const match = /^(\d+(?:\.\d+)?)(ms|s)$/.exec(value);
  if (!match) throw new TokensError(`Invalid tokens.json:\n  - "${name}" must be in ms or s, got "${value}"`);
  return match[2] === 's' ? Number(match[1]) * 1000 : Number(match[1]);
}

/**
 * @param {string} name
 * @param {string} prefix
 */
function stripPrefix(name, prefix) {
  if (!name.startsWith(prefix)) {
    throw new TokensError(`Invalid tokens.json:\n  - "${name}" must start with "${prefix}"`);
  }
  return name.slice(prefix.length);
}

/** @param {TokensSource} source */
function readFontScales(source) {
  return source.fontScale.tokens.map((token) => {
    const level = Number(stripPrefix(token.name, 'font-scale-'));
    const value = Number(token.value);
    if (!Number.isInteger(level) || !(value > 0)) {
      throw new TokensError(`Invalid tokens.json:\n  - "${token.name}" is not a valid font scale`);
    }
    return { level, value };
  });
}

/** @param {TokensSource} source */
function renderCss(source) {
  const { families, groups } = source.type;
  const textStyles = groups.flatMap((group) => group.styles);
  const durations = source.duration.tokens.map((token) => ({
    name: token.name,
    ms: parseMs(token.value, token.name),
  }));

  /**
   * @param {string} selector
   * @param {string[]} declarations
   */
  const rule = (selector, declarations) =>
    `${selector} {\n${declarations.map((line) => `  ${line}`).join('\n')}\n}`;

  // The default theme goes first: every selector has the same specificity, so order decides.
  const themes = [...source.color.themes].sort(
    (a, b) => Number(b.id === DEFAULT_THEME) - Number(a.id === DEFAULT_THEME),
  );
  const themeRules = themes.map(({ id }) =>
    rule(
      id === DEFAULT_THEME ? `:root,\n[data-theme="${id}"]` : `[data-theme="${id}"]`,
      source.color.tokens.map((token) => `--${token.name}: ${token.value[id]};`),
    ),
  );

  const reducedDurations = durations.map(({ name }) => `--${name}: 0ms;`);
  const reducedMotionMedia = [
    '@media (prefers-reduced-motion: reduce) {',
    '  :root {',
    ...reducedDurations.map((line) => `    ${line}`),
    '  }',
    '}',
  ].join('\n');

  const sections = [
    `/*\n${HEADER_LINES.map((line) => ` * ${line}`).join('\n')}\n */`,
    ...themeRules,
    rule(':root', ['--font-scale: 1;']),
    ...readFontScales(source).map(({ level, value }) =>
      rule(`[data-font-scale="${level}"]`, [`--font-scale: ${value};`]),
    ),
    rule('[data-font="dyslexia"]', [
      `--font-display: ${families.dyslexia};`,
      `--font-body: ${families.dyslexia};`,
    ]),
    rule(':root', durations.map(({ name, ms }) => `--${name}: ${ms}ms;`)),
    reducedMotionMedia,
    rule('[data-motion="reduced"]', reducedDurations),
    '/* Static values. Utilities point to these variables, so [data-font] can override the fonts. */',
    rule('@theme', [
      ...CLEARED_NAMESPACES.map((namespace) => `--${namespace}-*: initial;`),
      '--spacing-0: 0px;',
      ...source.spacing.tokens.map(
        (token) =>
          `--spacing-${stripPrefix(token.name, 'space-')}: ${parsePx(token.value, token.name)}px;`,
      ),
      ...source.size.tokens.map(
        (token) => `--spacing-${token.name}: ${parsePx(token.value, token.name)}px;`,
      ),
      ...source.radius.tokens.map(
        (token) =>
          `--radius-${stripPrefix(token.name, 'radius-')}: ${parsePx(token.value, token.name)}px;`,
      ),
      ...REQUIRED_FAMILIES.map((family) => `--font-${family}: ${families[family]};`),
      '--default-font-family: var(--font-body);',
    ]),
    [
      '/*',
      ' * Values that depend on other variables. "inline" makes each utility read the variable where it',
      ' * is used, so [data-theme] and [data-font-scale] work on any element, not only on <html>.',
      ' */',
    ].join('\n'),
    rule('@theme inline', [
      ...source.color.tokens.map((token) => `--color-${token.name}: var(--${token.name});`),
      ...textStyles.flatMap((style) => [
        `--text-${style.name}: calc(${parsePx(style.fontSize, style.name)}px * var(--font-scale));`,
        `--text-${style.name}--line-height: calc(${parsePx(style.lineHeight, style.name)}px * var(--font-scale));`,
        `--text-${style.name}--font-weight: ${style.fontWeight};`,
      ]),
    ]),
  ];
  return `${sections.join('\n\n')}\n`;
}

/** @param {string} value */
function quote(value) {
  return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
}

/** @param {TokensSource} source */
function renderTs(source) {
  const themeIds = source.color.themes.map((theme) => theme.id);

  /**
   * @param {string} name
   * @param {string[]} entries
   */
  const constObject = (name, entries) =>
    `export const ${name} = {\n${entries.map((entry) => `  ${entry},`).join('\n')}\n} as const;`;

  /** @param {Token[]} tokens */
  const pxEntries = (tokens) =>
    tokens.map((token) => `${quote(token.name)}: ${parsePx(token.value, token.name)}`);

  const colorThemes = themeIds.map((id) => {
    const entries = source.color.tokens.map(
      (token) => `    ${quote(token.name)}: ${quote(token.value[id] ?? '')},`,
    );
    return `  ${quote(id)}: {\n${entries.join('\n')}\n  },`;
  });

  const textStyleEntries = source.type.groups.flatMap((group) =>
    group.styles.map((style) => {
      const fields = [
        `fontSize: ${parsePx(style.fontSize, style.name)}`,
        `lineHeight: ${parsePx(style.lineHeight, style.name)}`,
        `fontWeight: ${quote(String(style.fontWeight))}`,
        `family: ${quote(group.family)}`,
      ];
      return `${quote(style.name)}: { ${fields.join(', ')} }`;
    }),
  );

  const sections = [
    HEADER_LINES.map((line) => `// ${line}`).join('\n'),
    `export const themeIds = [${themeIds.map(quote).join(', ')}] as const;\nexport type ThemeId = (typeof themeIds)[number];`,
    `export type ColorName =\n${source.color.tokens.map((token) => `  | ${quote(token.name)}`).join('\n')};`,
    `export const colors: Record<ThemeId, Record<ColorName, string>> = {\n${colorThemes.join('\n')}\n};`,
    `${constObject('spacing', pxEntries(source.spacing.tokens))}\nexport type SpacingName = keyof typeof spacing;`,
    `${constObject('radius', pxEntries(source.radius.tokens))}\nexport type RadiusName = keyof typeof radius;`,
    `${constObject('size', pxEntries(source.size.tokens))}\nexport type SizeName = keyof typeof size;`,
    `${constObject('textStyles', textStyleEntries)}\nexport type TextStyleName = keyof typeof textStyles;`,
    `${constObject(
      'fontScale',
      readFontScales(source).map(({ level, value }) => `${level}: ${value}`),
    )}\nexport type FontScaleLevel = keyof typeof fontScale;`,
    `// Milliseconds.\n${constObject(
      'durations',
      source.duration.tokens.map(
        (token) => `${quote(token.name)}: ${parseMs(token.value, token.name)}`,
      ),
    )}\nexport type DurationName = keyof typeof durations;`,
    `// Original CSS stacks. The mobile app maps each family to its loaded fonts.\n${constObject(
      'fontFamilies',
      REQUIRED_FAMILIES.map((family) => `${family}: ${quote(source.type.families[family] ?? '')}`),
    )}\nexport type FontFamilyName = keyof typeof fontFamilies;`,
  ];
  return `${sections.join('\n\n')}\n`;
}

/** @param {string} outputDir */
async function generate(outputDir) {
  /** @type {TokensSource} */
  const source = JSON.parse(await readFile(SOURCE_PATH, 'utf8'));
  validate(source);
  // Render everything before writing, so a failure never leaves partial output.
  const files = { 'tokens.css': renderCss(source), 'tokens.ts': renderTs(source) };
  await mkdir(outputDir, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    await writeFile(join(outputDir, name), content);
  }
  return { source, fileNames: Object.keys(files) };
}

async function build() {
  const { source, fileNames } = await generate(OUTPUT_DIR);
  const counts = {
    themes: source.color.themes.length,
    colors: source.color.tokens.length,
    spacing: source.spacing.tokens.length,
    radius: source.radius.tokens.length,
    size: source.size.tokens.length,
    'text styles': source.type.groups.flatMap((group) => group.styles).length,
    'font scales': source.fontScale.tokens.length,
    durations: source.duration.tokens.length,
  };
  console.log(`Generated ${fileNames.map((name) => `generated/${name}`).join(' and ')}`);
  for (const [label, count] of Object.entries(counts)) console.log(`- ${label}: ${count}`);
}

async function check() {
  const tempDir = await mkdtemp(join(tmpdir(), 'hackathon-tokens-'));
  try {
    const { fileNames } = await generate(tempDir);
    const outdated = [];
    for (const name of fileNames) {
      const expected = await readFile(join(tempDir, name), 'utf8');
      const current = await readFile(join(OUTPUT_DIR, name), 'utf8').catch(() => null);
      if (current !== expected) outdated.push(`generated/${name}`);
    }
    if (outdated.length > 0) {
      throw new TokensError(`Out of date: ${outdated.join(', ')}\nRun: ${BUILD_COMMAND}`);
    }
    console.log('generated/ is up to date.');
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

try {
  await (process.argv.includes('--check') ? check() : build());
} catch (error) {
  console.error(error instanceof TokensError ? error.message : error);
  process.exitCode = 1;
}
