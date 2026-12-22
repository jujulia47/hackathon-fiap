import { expect, test, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';
import { currentPage, pickColor, signUpNewGuardian, todayInSaoPaulo } from './support';

const { monthNames } = messages.ui;
const modes = messages.childModes;

/** Fills the child form; born this month, `age` years ago. Checks the suggested mode. */
async function addChild(page: Page, name: string, age: number, color: string, expectedMode: keyof typeof modes) {
  const main = currentPage(page);
  const { year, month } = todayInSaoPaulo();
  await main.getByRole('textbox', { name: messages.childForm.name, exact: true }).fill(name);
  const birth = main.getByRole('group', { name: messages.childForm.birthMonth });
  await birth.getByRole('combobox', { name: messages.ui.month, exact: true }).selectOption({ label: monthNames[month - 1] });
  await birth.getByRole('combobox', { name: messages.ui.year, exact: true }).selectOption(String(year - age));
  await pickColor(main, color);
  await expect(main.getByRole('radio', { name: modes[expectedMode].label })).toBeChecked();
  await main.getByRole('button', { name: messages.childForm.submit }).click();
  await expect(page.getByText(messages.childForm.added).first()).toBeVisible();
  await expect(main.getByRole('heading', { level: 3, name })).toBeVisible();
}

test('onboarding: create a family, add two children, finish, see them and edit one', async ({ page }) => {
  await signUpNewGuardian(page, 'Ana Teste');
  const main = currentPage(page);

  // Create the family.
  await main.getByRole('link', { name: messages.onboarding.choice.createFamily }).click();
  await expect(main.getByRole('heading', { level: 1, name: messages.onboarding.family.title })).toBeVisible();
  const family = messages.onboarding.family;
  // Spaces at the ends are trimmed before sending (the database refuses them).
  await main.getByRole('textbox', { name: family.familyName, exact: true }).fill('  Família Teste  ');
  await main.getByRole('textbox', { name: family.yourName, exact: true }).fill('Ana Teste');
  await pickColor(main, messages.ui.avatarColors.teal);
  await expect(main.getByRole('combobox', { name: family.timezone, exact: true })).toHaveValue('America/Sao_Paulo');
  await main.getByRole('button', { name: family.submit }).click();

  // Add two children: 8 years old (child) and 13 (teen).
  await expect(page).toHaveURL(/\/onboarding\/children$/);
  await expect(main.getByRole('heading', { level: 1, name: messages.onboarding.children.title })).toBeFocused();
  await addChild(page, 'Bia Teste', 8, messages.ui.avatarColors.gold, 'child');
  await main.getByRole('button', { name: messages.onboarding.children.addAnother }).click();
  await expect(main.getByRole('textbox', { name: messages.childForm.name, exact: true })).toBeFocused();
  await addChild(page, 'Caio Teste', 13, messages.ui.avatarColors.plum, 'teen');

  await main.getByRole('link', { name: messages.onboarding.children.finish }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(main.getByRole('heading', { level: 1, name: messages.dashboard.greeting('Ana Teste') })).toBeVisible();
  await expect(page.getByRole('banner').getByText('Família Teste', { exact: true })).toBeVisible();

  // /children lists both with the right mode.
  await page.getByRole('navigation').first().getByRole('link', { name: messages.appShell.items.children }).click();
  await expect(page).toHaveURL(/\/children$/);
  const bia = main.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Bia Teste' }) });
  const caio = main.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Caio Teste' }) });
  await expect(bia).toContainText(messages.children.age(8));
  await expect(bia).toContainText(modes.child.label);
  await expect(caio).toContainText(messages.children.age(13));
  await expect(caio).toContainText(modes.teen.label);
  await expect(bia).toContainText(messages.children.phoneNotPaired);

  // Edit Bia's name.
  await bia.getByRole('link', { name: 'Bia Teste' }).click();
  await expect(main.getByRole('heading', { level: 1, name: messages.children.profile.title('Bia Teste') })).toBeVisible();
  await main.getByRole('textbox', { name: messages.childForm.name, exact: true }).fill('Beatriz Teste');
  await main.getByRole('button', { name: messages.children.profile.submit }).click();
  await expect(main.getByRole('status').filter({ hasText: messages.children.profile.saved })).toBeFocused();
  await expect(main.getByRole('heading', { level: 1, name: messages.children.profile.title('Beatriz Teste') })).toBeVisible();

  await main.getByRole('link', { name: messages.children.backToList }).click();
  await expect(main.getByRole('link', { name: 'Beatriz Teste' })).toBeVisible();
  await expect(main.getByRole('link', { name: 'Bia Teste' })).toHaveCount(0);
});

test('a wrong invite code shows the error on the code field and stays on the screen', async ({ page }) => {
  await signUpNewGuardian(page, 'Davi Teste');
  const main = currentPage(page);
  const invite = messages.onboarding.invite;

  await main.getByRole('link', { name: messages.onboarding.choice.haveInvite }).click();
  await expect(main.getByRole('heading', { level: 1, name: invite.title })).toBeVisible();
  await main.getByRole('textbox', { name: invite.code, exact: true }).fill('ZZZZ-9999');
  await main.getByRole('textbox', { name: invite.yourName, exact: true }).fill('Davi Teste');
  await pickColor(main, messages.ui.avatarColors.forest);
  await main.getByRole('button', { name: invite.submit }).click();

  const code = main.getByRole('textbox', { name: invite.code, exact: true });
  await expect(code).toHaveAccessibleDescription(new RegExp(messages.errors.rule.invalid_code.replace('.', '\\.')));
  await expect(code).toBeFocused();
  await expect(main.getByRole('alert')).toContainText(messages.errors.rule.invalid_code);
  await expect(page).toHaveURL(/\/onboarding\/invite$/);
  await expect(code).toHaveValue('ZZZZ-9999');
});

test('the invite code in the URL fragment fills the code field', async ({ page }) => {
  await signUpNewGuardian(page, 'Eva Teste');
  await page.goto('/onboarding/invite#ABCD-2345');
  await expect(currentPage(page).getByRole('textbox', { name: messages.onboarding.invite.code, exact: true })).toHaveValue('ABCD-2345');
});

test('the onboarding forms fit a 360px phone without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signUpNewGuardian(page, 'Fábio Teste');
  for (const path of ['/onboarding', '/onboarding/family', '/onboarding/invite']) {
    await page.goto(path);
    await expect(currentPage(page).getByRole('heading', { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
