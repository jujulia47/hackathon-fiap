// Builds the map images of the app (B5-3) from design/ilustracoes/mapa (ADR-008: the SVG is the
// source, the app gets an optimized export). Run from the repository root:
//   node apps/mobile/scripts/build-map-images.mjs
//
// - The child's maps are used as drawn: their skies already follow the colored layer (morning
//   light blue, afternoon gold, evening coral and pink, night indigo).
// - The atlas (teen) keeps its sepia ground, but its morning, afternoon and evening skies were
//   cream: only the sky's gradient is swapped for the layer's colors (those of the "Meu dia"
//   banners), mixed with the atlas parchment so it stays an old map. The generated SVGs go to
//   design/ilustracoes/mapa/atlas-camada for review; the night sky was already indigo.
// - Output: WebP at @2x (780×1040) and @3x (1170×1560) in apps/mobile/assets/images/map; Metro
//   picks the phone's density, so a 2x phone never decodes the 3x image.
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const source = join(root, 'design/ilustracoes/mapa');
const generated = join(source, 'atlas-camada');
const output = join(root, 'apps/mobile/assets/images/map');

const MODES = { crianca: 'child', adolescente: 'teen' };
const PERIODS = { manha: 'morning', tarde: 'afternoon', fim: 'evening', noite: 'night' };
// The layer's skies (design/ilustracoes/banners-meu-dia), top and bottom of the gradient.
const LAYER_SKIES = { manha: ['#9fd6ff', '#ffd9c2'], tarde: ['#ffd25e', '#fff0b8'], fim: ['#ff8a6b', '#ffc2d1'] };
// How much of the layer's color goes into the atlas sky; the rest is its parchment.
const LAYER_SHARE = 0.55;
const SKY = /(<linearGradient id="sky"[^>]*>)<stop offset="0" stop-color="(#[0-9a-f]{6})"\/><stop offset="1" stop-color="(#[0-9a-f]{6})"\/>/i;

const mix = (a, b, share) => {
  const channel = (hex, index) => parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
  return `#${[0, 1, 2]
    .map((index) => Math.round(channel(a, index) * share + channel(b, index) * (1 - share)).toString(16).padStart(2, '0'))
    .join('')}`;
};

function svgOf(mode, period) {
  const svg = readFileSync(join(source, `mapa-${mode}-${period}.svg`), 'utf8');
  if (mode !== 'adolescente' || !(period in LAYER_SKIES)) return svg;
  const match = svg.match(SKY);
  if (!match) throw new Error(`No sky gradient in mapa-${mode}-${period}.svg`);
  const [top, bottom] = LAYER_SKIES[period];
  const sky = `${match[1]}<stop offset="0" stop-color="${mix(top, match[2], LAYER_SHARE)}"/><stop offset="1" stop-color="${mix(bottom, match[3], LAYER_SHARE)}"/>`;
  const swapped = svg.replace(SKY, sky);
  mkdirSync(generated, { recursive: true });
  writeFileSync(join(generated, `mapa-adolescente-${period}.svg`), swapped);
  return swapped;
}

mkdirSync(output, { recursive: true });
const rows = [];
for (const [mode, appMode] of Object.entries(MODES)) {
  for (const [period, appPeriod] of Object.entries(PERIODS)) {
    const svg = Buffer.from(svgOf(mode, period));
    for (const scale of [2, 3]) {
      const file = join(output, `map-${appMode}-${appPeriod}@${scale}x.webp`);
      await sharp(svg, { density: 72 * scale })
        .resize(390 * scale, 520 * scale)
        .webp({ quality: 82, effort: 6 })
        .toFile(file);
      rows.push(`${appMode}-${appPeriod}@${scale}x ${(statSync(file).size / 1024).toFixed(0)} KB`);
    }
  }
}
console.log(rows.join('\n'));
