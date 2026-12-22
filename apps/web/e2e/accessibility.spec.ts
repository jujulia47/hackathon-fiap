// One axe scan (WCAG 2.2 A and AA) per screen, in its main state, plus the states with errors.
// Known limitations, when there are any, live in docs/acessibilidade-pendencias.md.
import { expect, test, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';
import { guardianSession } from './guardian-session';
import { addChild, currentPage, goTo, signUpNewGuardian } from './support';
import { expectAccessible } from './support-axe';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** Waits for the screen's h1, so axe reads the loaded state, not the loading one. */
async function scan(page: Page, screen: string, heading: string | RegExp) {
  await expect(currentPage(page).getByRole('heading', { level: 1, name: heading })).toBeVisible();
  await expectAccessible(page, screen);
}

test('without a session: login, signup with its errors open, /invite', async ({ page }) => {
  await page.goto('/login');
  await scan(page, '/login', messages.auth.signIn.title);

  // A form error open: the login refused.
  const main = currentPage(page);
  await main.getByLabel(messages.auth.fields.email).fill('ninguem@example.com');
  await main.getByLabel(messages.auth.fields.password, { exact: true }).fill('uma senha que não existe');
  await main.getByRole('button', { name: messages.auth.signIn.submit }).click();
  await expect(main.getByRole('alert').first()).toBeVisible();
  await expectAccessible(page, '/login with the error');

  await page.goto('/signup');
  await scan(page, '/signup', messages.auth.signUp.title);
  // Every field wrong at once: the field errors.
  await currentPage(page).getByRole('button', { name: messages.auth.signUp.submit }).click();
  await expect(currentPage(page).getByText(messages.auth.errors.name_required).first()).toBeVisible();
  await expectAccessible(page, '/signup with field errors');

  // The link without a code, then the invite link as the guardian receives it (the code after #;
  // the page keeps it in this browser, so this order).
  await page.goto('/invite');
  await scan(page, '/invite without a code', messages.invitePage.noCodeTitle);
  await page.goto('/invite#code=ABCD2345');
  await scan(page, '/invite without a session', messages.invitePage.title);
});

test('the onboarding steps', async ({ page }) => {
  await signUpNewGuardian(page, 'Ana Teste');
  await scan(page, '/onboarding', messages.onboarding.choice.title);

  await page.goto('/onboarding/invite');
  await scan(page, '/onboarding/invite', messages.onboarding.invite.title);

  await page.goto('/onboarding/family');
  await scan(page, '/onboarding/family', messages.onboarding.family.title);
  const main = currentPage(page);
  await main.getByRole('textbox', { name: messages.onboarding.family.familyName, exact: true }).fill('Família Teste');
  await main.getByRole('textbox', { name: messages.onboarding.family.yourName, exact: true }).fill('Ana Teste');
  await main.locator('label').filter({ hasText: messages.ui.avatarColors.teal, visible: true }).click();
  await main.getByRole('button', { name: messages.onboarding.family.submit }).click();

  await expect(page).toHaveURL(/\/onboarding\/children$/);
  await scan(page, '/onboarding/children', messages.onboarding.children.title);
  await addChild(page, 'Lia Teste', 9, messages.ui.avatarColors.gold, 'child');
  await expectAccessible(page, '/onboarding/children with a child added');
});

test('the guardians area: dashboard, children, family and its invite, tasks and the task forms', async ({ page }) => {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const lia = await session.addChild('Lia Teste', 9, 'gold');
  await session.addChild('Teo Teste', 15, 'dusk');
  const task = await session.saveTask({ childId: lia.id, title: 'Escovar os dentes', icon: 'tooth', category: 'self_care', daysOfWeek: EVERY_DAY, timeOfDay: '08:00' });

  await page.goto('/dashboard');
  await scan(page, '/dashboard', messages.dashboard.greeting('Ana Teste'));
  await expect(currentPage(page).getByText(messages.dashboard.summaryTitle)).toBeVisible();
  await expectAccessible(page, '/dashboard with the week loaded');

  await goTo(page, 'children');
  await scan(page, '/children', messages.children.title);
  await currentPage(page).getByRole('link', { name: 'Lia Teste' }).click();
  await scan(page, '/children/[id]', messages.children.profile.title('Lia Teste'));
  await page.goto('/children/new');
  await scan(page, '/children/new', messages.children.newTitle);

  await goTo(page, 'family');
  await scan(page, '/family', messages.family.title);
  await currentPage(page).getByRole('button', { name: messages.family.invite }).first().click();
  const dialog = page.getByRole('dialog');
  await expectAccessible(page, '/family with the invite dialog');
  await dialog.getByRole('textbox', { name: messages.inviteDialog.name }).fill('Bruno Teste');
  await dialog.getByRole('button', { name: messages.inviteDialog.submit }).click();
  await expect(dialog.getByText(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/)).toBeVisible();
  await expectAccessible(page, '/family with the invite code shown');
  await dialog.getByRole('button', { name: messages.inviteDialog.done }).click();

  await goTo(page, 'tasks');
  await scan(page, '/tasks', messages.tasks.title);
  await expect(currentPage(page).getByRole('heading', { level: 2, name: 'Escovar os dentes' })).toBeVisible();
  await expectAccessible(page, '/tasks with a task');

  const catalog = messages.taskCatalog;
  await page.goto(`/tasks/new?child=${lia.id}`);
  await scan(page, '/tasks/new (first step)', messages.taskForm.newTitle);
  await currentPage(page).getByRole('button', { name: new RegExp(`^${catalog.fromCatalog} `) }).click();
  await expect(currentPage(page).getByRole('searchbox', { name: catalog.search })).toBeVisible();
  await expectAccessible(page, '/tasks/new (catalog)');
  await currentPage(page).getByRole('button', { name: /^Preparar a mochila \d/ }).click();
  await expect(currentPage(page).getByText(catalog.origin('Preparar a mochila'))).toBeVisible();
  await expectAccessible(page, '/tasks/new (form from the catalog)');

  // The ErrorSummary: the form from scratch, sent empty.
  await page.goto(`/tasks/new?child=${lia.id}`);
  await currentPage(page).getByRole('button', { name: new RegExp(`^${catalog.fromScratch} `) }).click();
  await currentPage(page).getByRole('button', { name: messages.taskForm.submitCreate }).click();
  await expect(currentPage(page).getByText(messages.ui.errorSummaryTitle)).toBeVisible();
  await expectAccessible(page, '/tasks/new with the ErrorSummary');

  await page.goto(`/tasks/${task.id}`);
  await scan(page, '/tasks/[id]', /Escovar os dentes/);
  await expect(currentPage(page).getByRole('textbox', { name: messages.taskForm.title, exact: true })).toHaveValue('Escovar os dentes');
  await expectAccessible(page, '/tasks/[id] loaded');
});
