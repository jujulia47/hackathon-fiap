// From the login to a task created from the catalog, with the keyboard only: Tab, Shift+Tab, Enter,
// Space and the arrows (and typing in the fields). No click. After every key, the focused element
// must be on the screen: never the page body, never something hidden or scrolled away.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';
import { guardianSession } from './guardian-session';
import { currentPage, PASSWORD, signUpNewGuardian } from './support';

const auth = messages.auth;
const catalog = messages.taskCatalog;
const MAX_STEPS = 80;

/** What has the focus, or why it is not visible: 'ok' when it is on the screen. */
async function focusState(page: Page): Promise<string> {
  return page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return 'the focus is on the page body';
    const rect = element.getBoundingClientRect();
    const onScreen = rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth;
    const shown = element.checkVisibility({ visibilityProperty: true });
    const name = `${element.tagName.toLowerCase()} "${(element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 40)}"`;
    return shown && onScreen ? 'ok' : `the focus is off the screen: ${name}`;
  });
}

async function expectFocusVisible(page: Page, after: string) {
  await expect.poll(() => focusState(page), { message: `after ${after}`, timeout: 3000 }).toBe('ok');
}

/** Presses a key and checks the focus is still visible. */
async function press(page: Page, key: string) {
  await page.keyboard.press(key);
  await expectFocusVisible(page, key);
}

/** Presses Tab (or Shift+Tab) until the target has the focus. */
async function tabTo(page: Page, target: Locator, key: 'Tab' | 'Shift+Tab' = 'Tab') {
  for (let step = 0; step < MAX_STEPS; step++) {
    if (await target.evaluate((element) => element === document.activeElement).catch(() => false)) return;
    await press(page, key);
  }
  await expect(target, `reached with ${key}`).toBeFocused();
}

test('login, then a task from the catalog, with the keyboard only; Esc closes the dialogs', async ({ browser, page }) => {
  // Setup in another browser: an account with a family and one child.
  const setup = await browser.newContext();
  const setupPage = await setup.newPage();
  const email = await signUpNewGuardian(setupPage, 'Ana Teste');
  const session = await guardianSession(setupPage);
  await session.createFamily('Família Teste', 'Ana Teste');
  await session.addChild('Lia Teste', 9, 'gold');
  await setup.close();

  // Login.
  await page.goto('/login');
  const main = currentPage(page);
  await tabTo(page, main.getByLabel(auth.fields.email));
  await page.keyboard.type(email);
  await tabTo(page, main.getByLabel(auth.fields.password, { exact: true }));
  await page.keyboard.type(PASSWORD);
  await tabTo(page, main.getByRole('button', { name: auth.signIn.submit }));
  await press(page, 'Enter');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expectFocusVisible(page, `going to ${String(/\/dashboard$/)}`);
  // The login screen left: the focus starts on the dashboard's title.
  await expect(main.getByRole('heading', { level: 1, name: messages.dashboard.greeting('Ana Teste') })).toBeFocused();

  // "Pular para o conteúdo": the first stop of the page (back to it with Shift+Tab), visible when
  // focused, and it moves the focus to <main>.
  const skip = page.getByRole('link', { name: messages.appShell.skipToContent });
  await tabTo(page, skip, 'Shift+Tab');
  // Nothing focusable comes before it in the page.
  const firstStop = await page.evaluate(
    () => document.querySelector<HTMLElement>('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')?.textContent,
  );
  expect(firstStop).toBe(messages.appShell.skipToContent);
  await expectFocusVisible(page, 'the skip link');
  await page.keyboard.press('Enter');
  await expect(main).toBeFocused();

  // The child tabs of the dashboard move with the arrows.
  await tabTo(page, main.getByRole('tab', { name: messages.dashboard.allChildren }));
  await press(page, 'ArrowRight');
  await expect(main.getByRole('tab', { name: 'Lia Teste' })).toBeFocused();
  await expect(page).toHaveURL(/\/dashboard\?child=/);
  await expectFocusVisible(page, `going to ${String(/\/dashboard\?child=/)}`);

  // To /tasks by the navigation, back with Shift+Tab.
  const nav = page.getByRole('navigation', { name: messages.appShell.navigation }).first();
  await tabTo(page, nav.getByRole('link', { name: messages.appShell.items.tasks }), 'Shift+Tab');
  await press(page, 'Enter');
  await expect(page).toHaveURL(/\/tasks$/);
  await expectFocusVisible(page, `going to ${String(/\/tasks$/)}`);
  await expect(main.getByRole('heading', { level: 1, name: messages.tasks.title })).toBeVisible();

  // "Nova tarefa", then the catalog.
  await tabTo(page, main.getByRole('link', { name: messages.tasks.newTask }));
  await press(page, 'Enter');
  await expect(main.getByRole('heading', { level: 2, name: catalog.startTitle })).toBeVisible();
  await tabTo(page, main.getByRole('button', { name: new RegExp(`^${catalog.fromCatalog} `) }));
  await press(page, 'Space');
  await expect(main.getByRole('heading', { level: 2, name: catalog.catalogTitle('Lia Teste') })).toBeFocused();
  await tabTo(page, main.getByRole('searchbox', { name: catalog.search }));
  await page.keyboard.type('mochila');
  await tabTo(page, main.getByRole('button', { name: /^Preparar a mochila \d/ }));
  await press(page, 'Enter');
  await expect(main.getByText(catalog.origin('Preparar a mochila'))).toBeFocused();

  // The days are the guardian's choice: Monday and Wednesday, with Space.
  const days = main.getByRole('group', { name: messages.taskForm.days });
  for (const day of ['Segunda', 'Quarta']) {
    await tabTo(page, days.getByRole('checkbox', { name: day }));
    await press(page, 'Space');
    await expect(days.getByRole('checkbox', { name: day })).toBeChecked();
  }
  await tabTo(page, main.getByRole('button', { name: messages.taskForm.submitCreate }));
  await press(page, 'Enter');
  await expect(page).toHaveURL(/\/tasks\?child=/);
  await expectFocusVisible(page, `going to ${String(/\/tasks\?child=/)}`);
  const card = main.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2, name: 'Preparar a mochila' }) });
  await expect(card).toContainText('Seg e Qua às 20:00');

  // Esc closes a dialog and gives the focus back to the button that opened it.
  const cancel = card.getByRole('button', { name: messages.tasks.cancelTask('Preparar a mochila') });
  await tabTo(page, cancel);
  await press(page, 'Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectFocusVisible(page, 'opening the dialog');
  await press(page, 'Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(cancel).toBeFocused();

  // The same in the invite dialog of /family, opened with Space.
  await tabTo(page, nav.getByRole('link', { name: messages.appShell.items.family }), 'Shift+Tab');
  await press(page, 'Enter');
  await expect(main.getByRole('heading', { level: 1, name: messages.family.title })).toBeVisible();
  const invite = main.getByRole('button', { name: messages.family.invite }).first();
  await tabTo(page, invite);
  await press(page, 'Space');
  await expect(page.getByRole('dialog')).toBeVisible();
  await press(page, 'Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(invite).toBeFocused();
});
