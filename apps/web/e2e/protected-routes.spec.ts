import { expect, test } from '@playwright/test';

// Every route needs a session, except the public list (src/proxy.ts): without one, the protected
// routes, the ones that exist and the ones still to come, go to /login.
test('without a session: the public routes open, every other route goes to the login', async ({ page }) => {
  for (const path of ['/', '/login', '/signup', '/invite']) {
    await page.goto(path);
    await expect(page, path).toHaveURL(new RegExp(`${path === '/' ? '/' : path}$`));
  }
  for (const path of ['/dashboard', '/tasks/new', '/confirmations', '/account']) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/login$/);
  }
  // A static file is not a route: it never goes through the proxy.
  const favicon = await page.request.get('/favicon.ico', { maxRedirects: 0 });
  expect(favicon.status()).toBe(200);
});
