import { expect, test, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';

const { fields } = messages.auth;
const NAME = 'Ana Teste';
// Long enough for the password policy, without the name or the email in it.
const PASSWORD = 'uma frase bem comprida';

// Cache Components keeps visited routes mounted but hidden (React Activity), so the signup form can
// still be in the DOM on /login. Queries start from the visible <main> to reach only the current page.
const currentPage = (page: Page) => page.getByRole('main');

async function expectGreeting(page: Page) {
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    currentPage(page).getByRole('heading', { name: messages.dashboard.greeting(NAME) }),
  ).toBeVisible();
}

test('sign up, sign out and sign in again reach the dashboard without a reload', async ({ page }) => {
  const email = `e2e-${Date.now()}-${test.info().repeatEachIndex}@example.com`;

  await page.goto('/signup');
  let main = currentPage(page);
  await main.getByLabel(fields.name).fill(NAME);
  await main.getByLabel(fields.email).fill(email);
  await main.getByLabel(fields.password, { exact: true }).fill(PASSWORD);
  await main.getByLabel(fields.passwordConfirmation).fill(PASSWORD);
  await main.getByRole('button', { name: messages.auth.signUp.submit }).click();
  await expectGreeting(page);

  // Sair lives in the account menu of the app shell header.
  await page.getByRole('button', { name: messages.appShell.accountMenu(NAME) }).click();
  await page.getByRole('button', { name: messages.appShell.signOut }).click();
  await expect(page).toHaveURL(/\/login$/);

  // A marker on window survives client-side navigation and disappears on a full page load.
  await page.evaluate(() => Object.assign(window, { e2eSameDocument: true }));

  main = currentPage(page);
  await main.getByLabel(fields.email).fill(email);
  await main.getByLabel(fields.password, { exact: true }).fill(PASSWORD);
  await main.getByRole('button', { name: messages.auth.signIn.submit }).click();
  await expectGreeting(page);

  expect(await page.evaluate(() => 'e2eSameDocument' in window)).toBe(true);
});
