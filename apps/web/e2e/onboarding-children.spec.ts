import { expect, test } from '@playwright/test';
import { messages } from '@/messages/pt-BR';
import { addChild, currentPage, pickColor, signUpNewGuardian } from './support';

const modes = messages.childModes;
const steps = messages.onboarding.children;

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
  // The color comes chosen (the first of the palette); the guardian can change it.
  await expect(main.getByRole('radio', { name: messages.ui.avatarColors.terracotta })).toBeChecked();
  await pickColor(main, messages.ui.avatarColors.teal);
  await expect(main.getByRole('combobox', { name: family.timezone, exact: true })).toHaveValue('America/Sao_Paulo');
  await main.getByRole('button', { name: family.submit }).click();

  // Add two children: 8 years old (child) and 13 (teen).
  await expect(page).toHaveURL(/\/onboarding\/children$/);
  await expect(main.getByRole('heading', { level: 1, name: messages.onboarding.children.title })).toBeFocused();
  // No child yet: "Adicionar filho" and "Adicionar depois", never "Concluir" nor "Cancelar".
  await expect(main.getByRole('link', { name: steps.later })).toBeVisible();
  await expect(main.getByRole('link', { name: steps.finish })).toHaveCount(0);
  await expect(main.getByRole('button', { name: messages.childForm.cancel })).toHaveCount(0);
  // The guardian is teal: the first free color, terracotta, comes chosen.
  await expect(main.getByRole('radio', { name: messages.ui.avatarColors.terracotta })).toBeChecked();
  await addChild(page, 'Bia Teste', 8, messages.ui.avatarColors.gold, 'child');

  // Form closed: "Adicionar outro filho" (secondary) and "Concluir" (primary).
  await expect(main.getByRole('link', { name: steps.finish })).toBeVisible();
  await main.getByRole('button', { name: steps.addAnother }).click();
  await expect(main.getByRole('textbox', { name: messages.childForm.name, exact: true })).toBeFocused();

  // Form open again: only "Adicionar filho" and "Cancelar". Cancelar asks first when something was typed.
  await expect(main.getByRole('link', { name: steps.finish })).toHaveCount(0);
  await main.getByRole('textbox', { name: messages.childForm.name, exact: true }).fill('Rascunho');
  await main.getByRole('button', { name: messages.childForm.cancel }).click();
  const discard = page.getByRole('dialog', { name: messages.childForm.discard.title });
  await discard.getByRole('button', { name: messages.childForm.discard.confirm }).click();
  await expect(main.getByRole('textbox', { name: messages.childForm.name, exact: true })).toHaveCount(0);
  await expect(main.getByRole('heading', { level: 2, name: steps.added })).toBeFocused();

  await main.getByRole('button', { name: steps.addAnother }).click();
  // Teal and gold are taken: terracotta is still the first free one.
  await expect(main.getByRole('radio', { name: messages.ui.avatarColors.terracotta })).toBeChecked();
  await addChild(page, 'Caio Teste', 13, messages.ui.avatarColors.plum, 'teen');

  await main.getByRole('link', { name: steps.finish }).click();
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

test('the color names are never cut, at 360px and in the onboarding column, at font scale 4', async ({ page }) => {
  await signUpNewGuardian(page, 'Gil Teste');
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/onboarding/family');
    const group = currentPage(page).getByRole('radiogroup', { name: messages.onboarding.family.yourColor });
    await expect(group).toBeVisible();
    await page.evaluate(() => {
      document.documentElement.dataset.fontScale = '4';
    });
    // Each option holds its whole name: nothing spills out of the option or of its name.
    const cut = await group.evaluate((element) =>
      [...element.querySelectorAll('label')]
        .filter((label) => {
          const name = label.querySelector('span.flex-auto')!;
          return label.scrollWidth > label.clientWidth || name.scrollWidth > name.clientWidth;
        })
        .map((label) => label.textContent),
    );
    expect(cut, `${width}px`).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${width}px`).toBeLessThanOrEqual(0);
  }
});
