// Turns the Design System icons (design/ilustracoes/icones/*.svg) into data both apps draw: the web
// with <svg>, the mobile with react-native-svg, each with its own Icon component.
// Run: npm run build --workspace @hackathon/icons. With --check it only compares and exits 1 when the
// output is stale (the CI and the package test run it that way).
//
// The files only use <path d> and <circle cx cy r> with a 2px stroke on a 24×24 grid; anything else
// stops the script, so a new kind of shape is noticed instead of silently dropped.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SOURCE_DIR = fileURLToPath(new URL('../../../design/ilustracoes/icones/', import.meta.url));
const OUTPUT = fileURLToPath(new URL('../generated/icons.ts', import.meta.url));

/**
 * File name (Portuguese, as in the Design System) -> icon name in the code.
 * @type {Record<string, string>}
 */
export const ICON_NAMES = {
  abaixo: 'chevron-down',
  adiar: 'postpone',
  ajustes: 'settings',
  alerta: 'alert',
  arvore: 'tree',
  avancar: 'forward',
  bandeira: 'flag',
  barco: 'boat',
  bola: 'ball',
  brilho: 'sparkle',
  busca: 'search',
  cadeado: 'lock',
  'caixa-de-entrada': 'inbox',
  calendario: 'calendar',
  cama: 'bed',
  carimbo: 'stamp',
  carrinho: 'cart',
  casa: 'house',
  chave: 'key',
  check: 'check',
  chuveiro: 'shower',
  coracao: 'heart',
  copiar: 'copy',
  crianca: 'child',
  cristal: 'crystal',
  desfazer: 'undo',
  diario: 'journal',
  escova: 'toothbrush',
  estrela: 'star',
  familia: 'family',
  fechar: 'close',
  filtro: 'filter',
  foco: 'focus',
  folha: 'leaf',
  info: 'info',
  lapis: 'pencil',
  lista: 'list',
  livro: 'book',
  lixeira: 'trash',
  loja: 'shop',
  lua: 'moon',
  mais: 'plus',
  mao: 'hand',
  mapa: 'map',
  menos: 'minus',
  menu: 'menu',
  moeda: 'coin',
  mochila: 'backpack',
  montanha: 'mountain',
  olho: 'eye',
  'olho-fechado': 'eye-off',
  ouvir: 'listen',
  panela: 'pan',
  pata: 'paw',
  pausa: 'pause',
  pe: 'footprint',
  'periodo-fim-do-dia': 'evening',
  'periodo-manha': 'morning',
  'periodo-noite': 'night',
  'periodo-tarde': 'afternoon',
  peixe: 'fish',
  pessoa: 'person',
  planta: 'plant',
  play: 'play',
  prato: 'plate',
  presente: 'gift',
  qrcode: 'qr-code',
  relogio: 'clock',
  roupa: 'shirt',
  sair: 'sign-out',
  'seta-baixo': 'arrow-down',
  'seta-cima': 'arrow-up',
  sino: 'bell',
  sol: 'sun',
  vassoura: 'broom',
  voltar: 'back',
};

/**
 * @typedef {{ kind: 'path', d: string } | { kind: 'circle', cx: number, cy: number, r: number }} IconShape
 */

/** @param {string} tag @param {string} name */
const attribute = (tag, name) => {
  const match = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  if (!match) throw new Error(`Missing ${name} in ${tag}`);
  return match[1] ?? '';
};

/**
 * The shapes of one SVG file, in order.
 * @param {string} svg
 * @param {string} file
 * @returns {IconShape[]}
 */
export function parseIcon(svg, file) {
  const root = svg.match(/<svg\b[^>]*>/)?.[0] ?? '';
  if (attribute(root, 'viewBox') !== '0 0 24 24' || attribute(root, 'stroke-width') !== '2') {
    throw new Error(`${file}: expected viewBox 0 0 24 24 and stroke-width 2`);
  }
  /** @type {IconShape[]} */
  const shapes = [];
  for (const [tag, kind] of svg.matchAll(/<(\w+)\b[^>]*\/?>/g)) {
    if (kind === 'svg') continue;
    if (kind === 'path') shapes.push({ kind: 'path', d: attribute(tag, 'd') });
    else if (kind === 'circle') {
      shapes.push({
        kind: 'circle',
        cx: Number(attribute(tag, 'cx')),
        cy: Number(attribute(tag, 'cy')),
        r: Number(attribute(tag, 'r')),
      });
    } else throw new Error(`${file}: unsupported <${kind}>`);
  }
  return shapes;
}

/** Every icon, keyed by its name in the code, sorted by name. */
export function readIcons(dir = SOURCE_DIR) {
  const files = readdirSync(dir).filter((file) => file.endsWith('.svg'));
  /** @type {Record<string, IconShape[]>} */
  const icons = {};
  for (const file of files) {
    const base = file.slice(0, -'.svg'.length);
    const name = ICON_NAMES[base];
    if (!name) throw new Error(`${file}: add its English name to ICON_NAMES`);
    icons[name] = parseIcon(readFileSync(`${dir}${file}`, 'utf8'), file);
  }
  return Object.fromEntries(Object.entries(icons).sort(([a], [b]) => a.localeCompare(b)));
}

/** @param {Record<string, IconShape[]>} icons */
function render(icons) {
  const lines = Object.entries(icons).map(([name, shapes]) => `  '${name}': ${JSON.stringify(shapes)},`);
  return `// Generated file, do not edit by hand.
// Source: design/ilustracoes/icones/*.svg. Regenerate with: npm run build --workspace @hackathon/icons

export type IconShape =
  | { kind: 'path'; d: string }
  | { kind: 'circle'; cx: number; cy: number; r: number };

export const ICONS = {
${lines.join('\n')}
} as const satisfies Record<string, readonly IconShape[]>;

export type IconName = keyof typeof ICONS;
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const output = render(readIcons());
  if (process.argv.includes('--check')) {
    if (readFileSync(OUTPUT, 'utf8') !== output) {
      console.error('generated/icons.ts is stale: run npm run build --workspace @hackathon/icons');
      process.exit(1);
    }
  } else {
    writeFileSync(OUTPUT, output);
    console.log(`Wrote ${OUTPUT}`);
  }
}

export { render };
