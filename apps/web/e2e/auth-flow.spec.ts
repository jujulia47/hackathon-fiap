import { expect, test, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';
import { currentPage, PASSWORD } from './support';

const { fields } = messages.auth;
const NAME = 'Ana Teste';
// Cache Components keeps visited routes mounted but hidden (React Activity), so the signup form can
// still be in the DOM on /login. Queries start from the visible <main> (currentPage) to reach only
// the current page.

// A new account has no family yet: the dashboard sends it to the onboarding.
async function expectOnboarding(page: Page) {
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(
    currentPage(page).getByRole('heading', { level: 1, name: messages.onboarding.choice.title }),
  ).toBeVisible();
}

/**
 * Submits an auth form and waits for its outcome: the onboarding, or the form's error summary
 * (role="alert" inside <main>). A refused sign-up or sign-in then fails at once with the message the
 * page shows, instead of a bare wait for a URL that never comes.
 */
async function submitAndExpectOnboarding(page: Page, submit: string) {
  const main = currentPage(page);
  await main.getByRole('button', { name: submit }).click();
  const onboarding = page.getByRole('heading', { level: 1, name: messages.onboarding.choice.title });
  const formError = main.getByRole('alert');
  await expect(onboarding.or(formError)).toBeVisible();
  expect(await formError.allInnerTexts(), 'the form showed an error').toEqual([]);
  await expectOnboarding(page);
}

test('sign up, sign out and sign in again reach the onboarding without a reload', async ({ page }) => {
  const email = `e2e-${Date.now()}-${test.info().repeatEachIndex}@example.com`;

  await page.goto('/signup');
  let main = currentPage(page);
  await main.getByLabel(fields.name).fill(NAME);
  await main.getByLabel(fields.email).fill(email);
  await main.getByLabel(fields.password, { exact: true }).fill(PASSWORD);
  await main.getByLabel(fields.passwordConfirmation).fill(PASSWORD);
  await submitAndExpectOnboarding(page, messages.auth.signUp.submit);

  // "Sair" is in the onboarding's header, outside <main>.
  await page.getByRole('banner').getByRole('button', { name: messages.onboarding.signOut }).click();
  await expect(page).toHaveURL(/\/login$/);

  // A marker on window survives client-side navigation and disappears on a full page load.
  await page.evaluate(() => Object.assign(window, { e2eSameDocument: true }));

  main = currentPage(page);
  await main.getByLabel(fields.email).fill(email);
  await main.getByLabel(fields.password, { exact: true }).fill(PASSWORD);
  await submitAndExpectOnboarding(page, messages.auth.signIn.submit);
  expect(await page.evaluate(() => 'e2eSameDocument' in window)).toBe(true);

  // Without a family, the dashboard itself also leads to the onboarding.
  await page.goto('/dashboard');
  await expectOnboarding(page);
});
