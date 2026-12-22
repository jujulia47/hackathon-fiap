import { expect, test, type Locator, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';

// Long enough for the password policy, without the name or the email in it.
export const PASSWORD = 'uma frase bem comprida';

/** The visible <main>: Cache Components keeps visited routes mounted but hidden. */
export const currentPage = (page: Page) => page.getByRole('main');

const uniqueEmail = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${test.info().workerIndex}@example.com`;

/** Signs a new guardian up; a new account lands on the onboarding. */
export async function signUpNewGuardian(page: Page, name: string) {
  await page.goto('/signup');
  const email = await fillSignUp(page, name);
  await expect(page).toHaveURL(/\/onboarding$/);
  return email;
}

/** Fills and sends the signup form of the current page. */
export async function fillSignUp(page: Page, name: string) {
  const { fields } = messages.auth;
  const email = uniqueEmail();
  const main = currentPage(page);
  await main.getByLabel(fields.name).fill(name);
  await main.getByLabel(fields.email).fill(email);
  await main.getByLabel(fields.password, { exact: true }).fill(PASSWORD);
  await main.getByLabel(fields.passwordConfirmation).fill(PASSWORD);
  await main.getByRole('button', { name: messages.auth.signUp.submit }).click();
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

/** Onboarding: creates the family in São Paulo time and stops at the children step. */
export async function createFamily(page: Page, familyName: string, guardianName: string) {
  const main = currentPage(page);
  const family = messages.onboarding.family;
  await main.getByRole('link', { name: messages.onboarding.choice.createFamily }).click();
  await main.getByRole('textbox', { name: family.familyName, exact: true }).fill(familyName);
  await main.getByRole('textbox', { name: family.yourName, exact: true }).fill(guardianName);
  await pickColor(main, messages.ui.avatarColors.teal);
  await main.getByRole('button', { name: family.submit }).click();
  await expect(page).toHaveURL(/\/onboarding\/children$/);
}

/** Fills the child form; born this month, `age` years ago. Checks the suggested mode. */
export async function addChild(
  page: Page,
  name: string,
  age: number,
  color: string,
  expectedMode: keyof typeof messages.childModes,
) {
  const main = currentPage(page);
  const { year, month } = todayInSaoPaulo();
  await main.getByRole('textbox', { name: messages.childForm.name, exact: true }).fill(name);
  const birth = main.getByRole('group', { name: messages.childForm.birthMonth });
  await birth
    .getByRole('combobox', { name: messages.ui.month, exact: true })
    .selectOption({ label: messages.ui.monthNames[month - 1] });
  await birth.getByRole('combobox', { name: messages.ui.year, exact: true }).selectOption(String(year - age));
  await pickColor(main, color);
  await expect(main.getByRole('radio', { name: messages.childModes[expectedMode].label })).toBeChecked();
  await main.getByRole('button', { name: messages.childForm.submit }).click();
  await expect(page.getByText(messages.childForm.added).first()).toBeVisible();
  await expect(main.getByRole('heading', { level: 3, name })).toBeVisible();
}

/** A link of the AppShell's navigation (the sidebar, on desktop). */
export async function goTo(page: Page, item: keyof typeof messages.appShell.items) {
  await page.getByRole('navigation').first().getByRole('link', { name: messages.appShell.items[item] }).click();
}
