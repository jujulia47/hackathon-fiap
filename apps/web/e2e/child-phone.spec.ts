import { expect, test, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';
import { guardianSession } from './guardian-session';
import { phoneSession } from './phone-session';
import { currentPage, goTo, signUpNewGuardian } from './support';

const phoneText = messages.children.phone;
const dialogText = messages.pairingDialog;
const CODE_PATTERN = /^\d{3} \d{3}$/;
// Right after the code arrives: 10:00, or a second or two less by the time the test reads it.
const FRESH_COUNTDOWN = new RegExp(`${dialogText.validFor('10:00')}|${dialogText.validFor('9:5\\d')}`);
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** Ana's family with Luísa and one task of hers, written through the API; the page on /children. */
async function anaWithLuisa(page: Page) {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const luisa = await session.addChild('Luísa Teste', 9, 'gold');
  const task = await session.saveTask({
    childId: luisa.id,
    title: 'Arrumar a mochila',
    icon: 'backpack',
    category: 'school',
    daysOfWeek: EVERY_DAY,
    timeOfDay: '20:00',
  });
  await page.goto('/children');
  return { luisa, task };
}

/** Luísa's card in the list of children (the link is only the name; the badges are beside it). */
const luisaCard = (page: Page) => currentPage(page).getByRole('listitem').filter({ hasText: 'Luísa Teste' });

/** Opens "Conectar celular" in the profile's phone section; returns the dialog and the code shown. */
async function openPairing(page: Page) {
  const section = currentPage(page).getByRole('region', { name: phoneText.title });
  await expect(section).toContainText(phoneText.none);
  await section.getByRole('button', { name: phoneText.connect }).click();
  const dialog = page.getByRole('dialog', { name: dialogText.title });
  const code = dialog.getByText(CODE_PATTERN);
  await expect(code).toBeVisible();
  return { section, dialog, code: (await code.textContent()) ?? '' };
}

test('Ana connects Luísa’s phone with the code on the screen, sees it connected and disconnects it', async ({ page }) => {
  const { task } = await anaWithLuisa(page);
  const main = currentPage(page);

  await expect(luisaCard(page)).toContainText(messages.children.phoneNotPaired);
  await main.getByRole('link', { name: 'Luísa Teste' }).click();
  await expect(main.getByRole('heading', { level: 1, name: messages.children.profile.title('Luísa Teste') })).toBeVisible();

  // Ana reads the code; the QR (same code) is beside it.
  const { section, dialog, code } = await openPairing(page);
  await expect(dialog.getByRole('img', { name: dialogText.qrLabel('Luísa Teste', code) })).toBeVisible();
  await expect(dialog).toContainText(dialogText.steps('Luísa Teste'));

  // The phone types it.
  const phone = await phoneSession();
  const context = await phone.pair(code);
  expect(context?.profile.displayName).toBe('Luísa Teste');
  expect(await phone.taskIds()).toEqual([task.id]);

  // The dialog finds out through the family's channel (or its 3-second polling while the channel is down).
  await expect(dialog.getByRole('heading', { name: dialogText.connectedTitle })).toBeVisible({ timeout: 10_000 });
  await expect(dialog).toContainText(dialogText.connectedPlatform(phoneText.platforms.android));
  await dialog.getByRole('button', { name: dialogText.done }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(section).toContainText(phoneText.connected);
  await expect(section).toContainText(phoneText.platforms.android);
  // Closed: the code is gone from the page.
  await expect(page.getByText(code)).toHaveCount(0);

  await goTo(page, 'children');
  await expect(luisaCard(page)).toContainText(messages.children.phonePaired);

  // Ana disconnects it.
  await main.getByRole('link', { name: 'Luísa Teste' }).click();
  await section.getByRole('button', { name: phoneText.disconnect }).click();
  const confirm = page.getByRole('dialog', { name: phoneText.disconnectTitle('Luísa Teste') });
  await confirm.getByRole('button', { name: phoneText.disconnect }).click();
  await expect(page.getByText(phoneText.disconnected)).toBeVisible();
  await expect(section).toContainText(phoneText.none);

  // The phone no longer reads Luísa's tasks.
  expect(await phone.taskIds()).toEqual([]);
  await goTo(page, 'children');
  await expect(luisaCard(page)).toContainText(messages.children.phoneNotPaired);
});

test('an expired code leaves the dialog with "Gerar outro código"', async ({ page }) => {
  // The browser's clock, faked from the start so the countdown can jump ahead.
  await page.clock.install();
  await anaWithLuisa(page);
  await currentPage(page).getByRole('link', { name: 'Luísa Teste' }).click();

  const { dialog, code } = await openPairing(page);
  await expect(dialog).toContainText(FRESH_COUNTDOWN);
  await page.clock.fastForward('10:00');

  await expect(dialog.getByRole('button', { name: dialogText.newCode })).toBeVisible();
  await expect(dialog.getByRole('status')).toHaveText(dialogText.announcements.expired);
  await expect(dialog.getByText(code)).toHaveCount(0);
  await expect(dialog.getByRole('img')).toHaveCount(0);

  await dialog.getByRole('button', { name: dialogText.newCode }).click();
  await expect(dialog.getByText(CODE_PATTERN)).toBeVisible();
  await expect(dialog).toContainText(FRESH_COUNTDOWN);
});
