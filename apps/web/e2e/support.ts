import { expect, test, type Locator, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';

// Long enough for the password policy, without the name or the email in it.
export const PASSWORD = 'uma frase bem comprida';

/** The visible <main>: Cache Components keeps visited routes mounted but hidden. */
export const currentPage = (page: Page) => page.getByRole('main');

/** Signs a new guardian up; a new account lands on the onboarding. */
export async function signUpNewGuardian(page: Page, name: string) {
  const { fields } = messages.auth;
  const email = `e2e-${Date.now()}-${test.info().workerIndex}-${test.info().repeatEachIndex}@example.com`;
  await page.goto('/signup');
  const main = currentPage(page);
  await main.getByLabel(fields.name).fill(name);
  await main.getByLabel(fields.email).fill(email);
  await main.getByLabel(fields.password, { exact: true }).fill(PASSWORD);
  await main.getByLabel(fields.passwordConfirmation).fill(PASSWORD);
  await main.getByRole('button', { name: messages.auth.signUp.submit }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  return email;
}

/** Year and month (1 to 12) of today in São Paulo, the family's timezone in these tests. */
export function todayInSaoPaulo() {
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' }).format(
    new Date(),
  );
  return { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) };
}

/** Picks a color of the AvatarColorPicker by clicking its option, as a person does (the radio is visually hidden). */
export async function pickColor(scope: Locator, colorName: string) {
  // visible: steps already seen stay mounted but hidden (Cache Components).
  await scope.locator('label').filter({ hasText: colorName, visible: true }).click();
  await expect(scope.getByRole('radio', { name: colorName })).toBeChecked();
}
