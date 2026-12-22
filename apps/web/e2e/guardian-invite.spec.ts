import { expect, test, type Browser, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';
import { addChild, createFamily, currentPage, fillSignUp, goTo, pickColor, signUpNewGuardian } from './support';

const dialogText = messages.inviteDialog;
const invitePage = messages.invitePage;
const CODE_PATTERN = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/;

/** Ana's family with one child, ending on /family. */
async function familyWithAChild(page: Page, guardian: string, child: string) {
  await signUpNewGuardian(page, guardian);
  await createFamily(page, `Família de ${guardian}`, guardian);
  await addChild(page, child, 9, messages.ui.avatarColors.gold, 'child');
  await currentPage(page).getByRole('link', { name: messages.onboarding.children.finish }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await goTo(page, 'family');
  await expect(currentPage(page).getByRole('heading', { level: 1, name: messages.family.title })).toBeVisible();
}

/** Creates an invite in the dialog; returns the code and the link shown, the dialog still open. */
async function invite(page: Page, invitedName: string) {
  await currentPage(page).getByRole('button', { name: messages.family.invite }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: dialogText.name }).fill(invitedName);
  await dialog.getByRole('button', { name: dialogText.submit }).click();
  const code = dialog.getByText(CODE_PATTERN);
  await expect(code).toBeVisible();
  const link = await dialog.getByRole('textbox', { name: dialogText.link }).inputValue();
  return { code: (await code.textContent()) ?? '', link, dialog };
}

/** A second person, in a browser of their own (no shared cookies or sessionStorage). */
async function otherBrowser(browser: Browser) {
  const context = await browser.newContext();
  return { context, page: await context.newPage() };
}

test('a guardian invites another, who signs up from the link and joins the family', async ({ browser, page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await familyWithAChild(page, 'Ana Teste', 'Lia Teste');

  // Ana invites Bruno and copies the code from the screen.
  const { code, link, dialog } = await invite(page, '  Bruno   Teste ');
  await dialog.getByRole('button', { name: dialogText.copyCode }).click();
  await expect(dialog.getByRole('status')).toHaveText(dialogText.codeCopied);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  expect(link).toBe(`${new URL(page.url()).origin}/invite#code=${code.replace('-', '')}`);
  await dialog.getByRole('button', { name: dialogText.done }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  const invites = currentPage(page).getByRole('region', { name: messages.family.invitesTitle });
  await expect(invites).toContainText('Bruno Teste');
  await expect(invites).toContainText(messages.family.inviteStatus.active);
  // The code is shown only once: it is gone from the page.
  await expect(page.getByText(code)).toHaveCount(0);

  // Bruno, in another browser, opens the link and creates his account.
  const bruno = await otherBrowser(browser);
  await bruno.page.goto(link);
  await expect(currentPage(bruno.page).getByRole('heading', { level: 1, name: invitePage.title })).toBeVisible();
  // The code left the address as soon as the page read it.
  await expect(bruno.page).toHaveURL(/\/invite$/);
  await currentPage(bruno.page).getByRole('link', { name: invitePage.signUp }).click();
  await fillSignUp(bruno.page, 'Bruno Teste');

  // He lands on the invite form with the code filled; the stored code is used once.
  await expect(bruno.page).toHaveURL(/\/onboarding\/invite$/);
  const main = currentPage(bruno.page);
  await expect(main.getByRole('textbox', { name: messages.onboarding.invite.code, exact: true })).toHaveValue(code);
  expect(await bruno.page.evaluate(() => sessionStorage.length)).toBe(0);
  await main.getByRole('textbox', { name: messages.onboarding.invite.yourName, exact: true }).fill('Bruno Teste');
  await pickColor(main, messages.ui.avatarColors.dusk);
  await main.getByRole('button', { name: messages.onboarding.invite.submit }).click();
  await expect(bruno.page).toHaveURL(/\/dashboard$/);
  await expect(main.getByRole('heading', { level: 1, name: messages.dashboard.greeting('Bruno Teste') })).toBeVisible();

  // Bruno sees the family's children.
  await goTo(bruno.page, 'children');
  await expect(main.getByRole('link', { name: 'Lia Teste' })).toBeVisible();
  await bruno.context.close();

  // Ana reloads /family: Bruno is a guardian now, and the accepted invite left the list.
  await page.reload();
  const guardians = currentPage(page).getByRole('region', { name: messages.family.guardiansTitle });
  await expect(guardians).toContainText('Bruno Teste');
  await expect(guardians).toContainText(`Ana Teste ${messages.family.you}`);
  await expect(currentPage(page).getByRole('region', { name: messages.family.invitesTitle })).not.toContainText('Bruno Teste');
});

test('a canceled invite: its link gives the invalid code error', async ({ browser, page }) => {
  await familyWithAChild(page, 'Ana Teste', 'Lia Teste');
  const { link, dialog } = await invite(page, 'Carla Teste');
  await dialog.getByRole('button', { name: dialogText.done }).click();

  // Cancel, after the destructive confirmation.
  await currentPage(page).getByRole('button', { name: messages.family.cancelInviteOf('Carla Teste') }).click();
  const confirm = page.getByRole('dialog', { name: messages.family.cancelTitle('Carla Teste') });
  await confirm.getByRole('button', { name: messages.family.cancelInvite }).click();
  await expect(page.getByText(messages.family.canceled).first()).toBeVisible();
  await expect(currentPage(page).getByRole('heading', { name: messages.family.invitesEmptyTitle })).toBeVisible();

  // Ana herself opening the link: she already has a family.
  await page.goto(link);
  await expect(currentPage(page).getByRole('heading', { level: 1, name: invitePage.alreadyTitle })).toBeVisible();
  await expect(currentPage(page).getByRole('link', { name: invitePage.goToDashboard })).toBeVisible();

  // Carla uses the canceled link.
  const carla = await otherBrowser(browser);
  await carla.page.goto(link);
  await currentPage(carla.page).getByRole('link', { name: invitePage.signUp }).click();
  await fillSignUp(carla.page, 'Carla Teste');
  await expect(carla.page).toHaveURL(/\/onboarding\/invite$/);
  const main = currentPage(carla.page);
  await main.getByRole('textbox', { name: messages.onboarding.invite.yourName, exact: true }).fill('Carla Teste');
  await pickColor(main, messages.ui.avatarColors.rose);
  await main.getByRole('button', { name: messages.onboarding.invite.submit }).click();
  const code = main.getByRole('textbox', { name: messages.onboarding.invite.code, exact: true });
  await expect(code).toHaveAccessibleDescription(new RegExp(messages.errors.rule.invalid_code.replace('.', '\\.')));
  await expect(carla.page).toHaveURL(/\/onboarding\/invite$/);
  await carla.context.close();
});

test('/invite without a code asks to check the link', async ({ page }) => {
  await page.goto('/invite');
  await expect(currentPage(page).getByRole('heading', { level: 1, name: invitePage.noCodeTitle })).toBeVisible();
  await page.goto('/invite#code=');
  await expect(currentPage(page).getByRole('heading', { level: 1, name: invitePage.noCodeTitle })).toBeVisible();
});

test('signed in without a family, the link goes straight to the filled invite form', async ({ page }) => {
  await signUpNewGuardian(page, 'Davi Teste');
  await page.goto('/invite#code=abcd2345');
  await expect(page).toHaveURL(/\/onboarding\/invite$/);
  await expect(
    currentPage(page).getByRole('textbox', { name: messages.onboarding.invite.code, exact: true }),
  ).toHaveValue('ABCD-2345');
});
