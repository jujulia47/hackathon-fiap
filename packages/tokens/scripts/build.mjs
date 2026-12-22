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
 * @typedef {{ name: string, value: Record<string, string>, color?: string }} ThemedToken
 * @typedef {{ x: string, y: string, blur: string, spread: string, color: string }} ShadowLayer
 * @typedef {{ shadow: ShadowLayer[] } | { edge: { width: string, color: string } }} ElevationValue
 * @typedef {{ name: string, value: Record<string, ElevationValue> }} ElevationToken
 * @typedef {{
 *   color: { themes: { id: string, name: string }[], tokens: ColorToken[] },
 *   type: {
 *     families: Record<string, string>,
 *     groups: { name: string, family: string, styles: TextStyle[] }[],
 *   },
 *   spacing: { tokens: Token[] },
 *   radius: { tokens: Token[] },
 *   border: { tokens: Token[], themed: ThemedToken[] },
 *   opacity: { tokens: Token[] },
 *   elevation: { tokens: ElevationToken[] },
 *   size: { tokens: Token[] },
 *   fontScale: { tokens: Token[] },
 *   duration: { tokens: Token[] },
 * }} TokensSource
 */

const SOURCE_PATH = fileURLToPath(new URL('../tokens.json', import.meta.url));
const OUTPUT_DIR = fileURLToPath(new URL('../generated', import.meta.url));
const BUILD_COMMAND = 'npm run build --workspace @hackathon/tokens';
const DEFAULT_THEME = 'light';
// code: monospaced, for codes people copy or read aloud (the invite code). It stays monospaced
// under data-font="dyslexia": equal widths keep the groups of characters easy to compare.
const REQUIRED_FAMILIES = ['display', 'body', 'dyslexia', 'code'];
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
    'border.tokens': [...source.border.tokens, ...source.border.themed].map((token) => token.name),
    'opacity.tokens': source.opacity.tokens.map((token) => token.name),
    'elevation.tokens': source.elevation.tokens.map((token) => token.name),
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

  const colorNames = source.color.tokens.map((token) => token.name);
  for (const token of source.border.themed) {
    if (token.color && !colorNames.includes(token.color)) {
      problems.push(`border.themed: "${token.name}" uses unknown color "${token.color}"`);
    }
    const missing = themeIds.filter((id) => !token.value?.[id]?.trim());
    if (missing.length > 0) {
      problems.push(`border.themed: "${token.name}" has no value for: ${missing.join(', ')}`);
    }
  }

  for (const token of source.elevation.tokens) {
    for (const id of themeIds) {
      const value = token.value?.[id];
      const where = `elevation.tokens: "${token.name}" (${id})`;
      if (!value) {
        problems.push(`${where} has no value`);
      } else if ('shadow' in value === 'edge' in value) {
        problems.push(`${where} needs either "shadow" or "edge"`);
      } else if ('shadow' in value && !(Array.isArray(value.shadow) && value.shadow.length > 0)) {
        problems.push(`${where} needs at least one shadow layer`);
      } else if ('edge' in value && !colorNames.includes(value.edge.color)) {
        problems.push(`${where} uses unknown color "${value.edge.color}"`);
      }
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
 * A number between 0 and 1.
 * @param {string} value
 * @param {string} name
 */
function parseOpacity(value, name) {
  const number = Number(value);
  if (!/^\d*\.?\d+$/.test(value) || number < 0 || number > 1) {
    throw new TokensError(`Invalid tokens.json:\n  - "${name}" must be a number from 0 to 1, got "${value}"`);
  }
  return number;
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

/**
 * A shadow is drawn as box-shadow layers; an edge as an inner line in a color token, like
 * surface-edge.
 * @param {ElevationValue} value
 * @param {string} name
 */
function elevationCss(value, name) {
  if ('edge' in value) {
    return `inset 0 0 0 ${parsePx(value.edge.width, name)}px var(--${value.edge.color})`;
  }
  return value.shadow
    .map(
      (layer) =>
        `${['x', 'y', 'blur', 'spread'].map((key) => `${parsePx(layer[/** @type {'x'} */ (key)], name)}px`).join(' ')} ${layer.color}`,
    )
    .join(', ');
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
      [
        ...source.color.tokens.map((token) => `--${token.name}: ${token.value[id]};`),
        ...source.border.themed.map(
          (token) => `--${token.name}: ${parsePx(token.value[id] ?? '', `${token.name} (${id})`)}px;`,
        ),
        ...source.elevation.tokens.map(
          (token) =>
            `--${token.name}: ${elevationCss(/** @type {ElevationValue} */ (token.value[id]), `${token.name} (${id})`)};`,
        ),
      ],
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
    rule(':root', [
      ...source.border.tokens.map((token) => `--${token.name}: ${parsePx(token.value, token.name)}px;`),
      ...source.opacity.tokens.map(
        (token) => `--${token.name}: ${parseOpacity(token.value, token.name)};`,
      ),
    ]),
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
      // Border widths as spacing too, for offsets that follow a border (inset-y-border-thin).
      ...source.border.tokens.map(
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
    [
      '/*',
      ' * Utilities for the border, opacity, hover-edge and elevation tokens. Tailwind takes border, outline and',
      ' * opacity widths as bare numbers, not from a theme namespace, so each token gets a named utility.',
      ' */',
    ].join('\n'),
    ...renderUtilities(source),
  ];
  return `${sections.join('\n\n')}\n`;
}

/**
 * @param {string} name
 * @param {string[]} declarations
 */
function utility(name, declarations) {
  return `@utility ${name} {\n${declarations.map((line) => `  ${line}`).join('\n')}\n}`;
}

/** @param {TokensSource} source */
function renderUtilities(source) {
  const widths = source.border.tokens.map((token) => ({
    // border-thin -> thin
    suffix: stripPrefix(token.name, 'border-'),
    variable: `var(--${token.name})`,
  }));
  return [
    ...widths.flatMap(({ suffix, variable }) => [
      utility(`border-${suffix}`, ['border-style: var(--tw-border-style, solid);', `border-width: ${variable};`]),
      utility(`outline-${suffix}`, ['outline-style: var(--tw-outline-style, solid);', `outline-width: ${variable};`]),
      utility(`outline-offset-${suffix}`, [`outline-offset: ${variable};`]),
      utility(`decoration-${suffix}`, [`text-decoration-thickness: ${variable};`]),
    ]),
    ...source.border.themed.map((token) =>
      // An inner edge, inside any border, in the token's color (the text color by default); 0px
      // draws nothing.
      utility(token.name, [
        `box-shadow: inset 0 0 0 var(--${token.name}) ${token.color ? `var(--${token.color})` : 'currentcolor'};`,
      ]),
    ),
    ...source.opacity.tokens.map((token) => utility(token.name, [`opacity: var(--${token.name});`])),
    // A shadow in some themes and an inner edge in others: both are box-shadow, so one utility.
    ...source.elevation.tokens.map((token) => utility(token.name, [`box-shadow: var(--${token.name});`])),
  ];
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
    `${constObject('borderWidth', pxEntries(source.border.tokens))}\nexport type BorderWidthName = keyof typeof borderWidth;`,
    `// Border widths that change per theme.\nexport const themedBorderWidth: Record<ThemeId, Record<${source.border.themed
      .map((token) => quote(token.name))
      .join(' | ')}, number>> = {\n${themeIds
      .map(
        (id) =>
          `  ${quote(id)}: { ${source.border.themed
            .map((token) => `${quote(token.name)}: ${parsePx(token.value[id] ?? '', token.name)}`)
            .join(', ')} },`,
      )
      .join('\n')}\n};`,
    `${constObject(
      'opacity',
      source.opacity.tokens.map((token) => `${quote(token.name)}: ${parseOpacity(token.value, token.name)}`),
    )}\nexport type OpacityName = keyof typeof opacity;`,
    [
      '// Shadow layers (px), or an inner edge in a color token where a shadow would not show.',
      'export type ShadowLayer = { x: number; y: number; blur: number; spread: number; color: string };',
      'export type Elevation =',
      "  | { kind: 'shadow'; layers: readonly ShadowLayer[] }",
      "  | { kind: 'edge'; width: number; color: ColorName };",
      `export type ElevationName = ${source.elevation.tokens.map((token) => quote(token.name)).join(' | ')};`,
      `export const elevation: Record<ThemeId, Record<ElevationName, Elevation>> = {\n${themeIds
        .map(
          (id) =>
            `  ${quote(id)}: {\n${source.elevation.tokens
              .map((token) => `    ${quote(token.name)}: ${elevationTs(/** @type {ElevationValue} */ (token.value[id]), token.name)},`)
              .join('\n')}\n  },`,
        )
        .join('\n')}\n};`,
    ].join('\n'),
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

/**
 * @param {ElevationValue} value
 * @param {string} name
 */
function elevationTs(value, name) {
  if ('edge' in value) {
    return `{ kind: 'edge', width: ${parsePx(value.edge.width, name)}, color: ${quote(value.edge.color)} }`;
  }
  const layers = value.shadow.map(
    (layer) =>
      `{ x: ${parsePx(layer.x, name)}, y: ${parsePx(layer.y, name)}, blur: ${parsePx(layer.blur, name)}, spread: ${parsePx(layer.spread, name)}, color: ${quote(layer.color)} }`,
  );
  return `{ kind: 'shadow', layers: [${layers.join(', ')}] }`;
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
    border: source.border.tokens.length + source.border.themed.length,
    opacity: source.opacity.tokens.length,
    elevation: source.elevation.tokens.length,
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
