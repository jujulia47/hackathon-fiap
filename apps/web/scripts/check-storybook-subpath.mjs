// Serves the Storybook build (storybook-static) under a subpath, as GitHub Pages does
// (https://<user>.github.io/hackathon-fiap/), and opens it in Chromium. Fails when a request of the
// page fails or answers 4xx/5xx (a path that assumed "/"), when the fonts of the Design System do
// not load, or when the tokens are not applied.
//
//   npm run build-storybook && npm run check:storybook-subpath
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from 'playwright';

const BASE = '/hackathon-fiap/';
const ROOT = resolve(import.meta.dirname, '../storybook-static');
const STORIES = ['ui-button--primary', 'painel-dashboardscreen--all-children'];
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

if (!existsSync(join(ROOT, 'index.html'))) {
  console.error('No storybook-static/index.html: run npm run build-storybook first.');
  process.exit(1);
}

// Only what is under BASE exists, as on Pages: a request to "/assets/..." is a 404.
const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  if (!path.startsWith(BASE)) return void response.writeHead(404).end();
  let file = normalize(join(ROOT, path.slice(BASE.length)));
  if (!file.startsWith(ROOT)) return void response.writeHead(403).end();
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) return void response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;

const problems = [];
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`${response.status()} ${new URL(response.url()).pathname}`);
  });
  page.on('requestfailed', (request) => problems.push(`failed ${new URL(request.url()).pathname}`));

  // The manager (the Storybook UI) under the subpath.
  await page.goto(`${origin}${BASE}`, { waitUntil: 'networkidle' });
  if (!(await page.title())) problems.push('the manager has no title');

  for (const id of STORIES) {
    await page.goto(`${origin}${BASE}iframe.html?id=${id}&viewMode=story`, { waitUntil: 'networkidle' });
    await page.locator('#storybook-root > *').first().waitFor({ timeout: 15_000 });
    const check = await page.evaluate(async () => {
      await document.fonts.ready;
      const loaded = [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family.replaceAll('"', ''));
      const root = getComputedStyle(document.documentElement);
      return {
        loaded: [...new Set(loaded)],
        token: root.getPropertyValue('--color-surface-page').trim(),
        bodyFont: getComputedStyle(document.body).fontFamily,
      };
    });
    if (!check.token) problems.push(`${id}: the tokens (--color-surface-page) are not applied`);
    if (!check.loaded.includes('Atkinson Hyperlegible')) problems.push(`${id}: the body font did not load (${check.loaded.join(', ') || 'none'})`);
    console.log(`${id}: fonts ${check.loaded.join(', ')}; --color-surface-page ${check.token}; body ${check.bodyFont}`);
  }
  // A heading font loads only where a heading uses it: the dashboard has them.
  const fonts = await page.evaluate(() => [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family.replaceAll('"', '')));
  if (!fonts.includes('Fraunces')) problems.push('the display font (Fraunces) did not load on the dashboard');
} finally {
  await browser.close();
  server.close();
}

if (problems.length > 0) {
  console.error(`Storybook under ${BASE}: ${problems.length} problem(s)`);
  for (const problem of [...new Set(problems)]) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(`Storybook under ${BASE}: every request answered, fonts and tokens applied.`);
