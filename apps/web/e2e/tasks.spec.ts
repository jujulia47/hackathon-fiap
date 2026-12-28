import { expect, test, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';
import { guardianSession } from './guardian-session';
import { withoutRealtime } from './fixtures/without-realtime';
import { currentPage, signUpNewGuardian } from './support';

const text = messages.tasks;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** Ana's family with Lia (9) and Theo (14), one task each, created through save_task as Ana. */
async function familyWithTasks(page: Page) {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const lia = await session.addChild('Lia Teste', 9, 'gold');
  const theo = await session.addChild('Theo Teste', 14, 'dusk');
  await session.saveTask({ childId: lia.id, title: 'Arrumar a mochila', icon: 'backpack', category: 'school', needsConfirmation: true, crystals: 3, daysOfWeek: EVERY_DAY, timeOfDay: '20:00' });
  await session.saveTask({ childId: theo.id, title: 'Regar as plantas', icon: 'plant', category: 'home', crystals: 1, daysOfWeek: [0, 6], timeOfDay: '10:00' });
  await page.goto('/tasks');
  await expect(currentPage(page).getByRole('heading', { level: 1, name: text.title })).toBeVisible();
  return { lia, theo };
}

const taskCard = (page: Page, title: string) =>
  currentPage(page).getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2, name: title, exact: true }) });

test('lists the tasks of both children; a child tab shows only theirs and goes in the URL', async ({ page }) => {
  const { theo } = await familyWithTasks(page);
  const main = currentPage(page);

  // By time: Theo's 10:00 task before Lia's 20:00 task.
  await expect(main.getByRole('heading', { level: 2 })).toHaveText(['Regar as plantas', 'Arrumar a mochila']);
  const plants = taskCard(page, 'Regar as plantas');
  await expect(plants).toContainText('Fins de semana às 10:00');
  await expect(plants).toContainText(text.categories.home);
  await expect(plants).toContainText('Casa e família');
  await expect(plants).toContainText(text.withoutConfirmation);
  await expect(plants).toContainText('1 cristal');
  await expect(plants).toContainText('Theo Teste');
  await expect(taskCard(page, 'Arrumar a mochila')).toContainText(text.withConfirmation);

  await main.getByRole('tab', { name: 'Theo Teste' }).click();
  await expect(page).toHaveURL(new RegExp(`/tasks\\?child=${theo.id}$`));
  await expect(main.getByRole('heading', { level: 2 })).toHaveText(['Regar as plantas']);

  // The tab is in the URL: a reload keeps it, and back returns to "Todos".
  await page.reload();
  await expect(currentPage(page).getByRole('tab', { name: 'Theo Teste' })).toHaveAttribute('aria-selected', 'true');
  await expect(currentPage(page).getByRole('heading', { level: 2 })).toHaveText(['Regar as plantas']);
  await page.goBack();
  await expect(page).toHaveURL(/\/tasks$/);
  await expect(currentPage(page).getByRole('tab', { name: text.allChildren })).toHaveAttribute('aria-selected', 'true');
  await expect(currentPage(page).getByRole('heading', { level: 2 })).toHaveCount(2);
});

test('pauses and resumes a task', async ({ page }) => {
  await familyWithTasks(page);
  const card = taskCard(page, 'Arrumar a mochila');
  await card.getByRole('button', { name: text.pauseTask('Arrumar a mochila') }).click();
  await expect(page.getByText(text.pausedToast).first()).toBeVisible();
  await expect(card).toContainText(text.paused);

  // Saved in the database: still paused after a reload.
  await page.reload();
  const reloaded = taskCard(page, 'Arrumar a mochila');
  await expect(reloaded).toContainText(text.paused);
  await reloaded.getByRole('button', { name: text.resumeTask('Arrumar a mochila') }).click();
  await expect(page.getByText(text.resumedToast).first()).toBeVisible();
  await expect(reloaded).not.toContainText(text.paused);
  await expect(reloaded.getByRole('button', { name: text.pauseTask('Arrumar a mochila') })).toBeVisible();
});

test('cancels after the confirmation: it leaves "Ativas e pausadas" and shows in "Canceladas"', async ({ page }) => {
  await familyWithTasks(page);
  const main = currentPage(page);
  await taskCard(page, 'Arrumar a mochila').getByRole('button', { name: text.cancelTask('Arrumar a mochila') }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(text.cancelDescription);
  await dialog.getByRole('button', { name: text.confirmCancel }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(text.canceledToast).first()).toBeVisible();
  await expect(main.getByRole('heading', { level: 2 })).toHaveText(['Regar as plantas']);

  await main.getByRole('combobox', { name: text.situation }).selectOption({ label: text.situations.canceled });
  await expect(page).toHaveURL(/\/tasks\?status=canceled$/);
  await expect(main.getByRole('heading', { level: 2 })).toHaveText(['Arrumar a mochila']);
  const canceled = taskCard(page, 'Arrumar a mochila');
  await expect(canceled).toContainText(text.canceled);
  await expect(canceled.getByRole('button')).toHaveCount(0);
});

test('version conflict: paused in one tab, canceling in the other shows who changed it', async ({ page, context }) => {
  await familyWithTasks(page);
  // The other tab holds the version it read: without Realtime there, the pause cannot reach it
  // before the click (with it, it sometimes did, and there was no conflict). See the fixture.
  const other = await context.newPage();
  await withoutRealtime(other);
  await other.goto('/tasks');
  await expect(taskCard(other, 'Arrumar a mochila')).toBeVisible();

  await taskCard(page, 'Arrumar a mochila').getByRole('button', { name: text.pauseTask('Arrumar a mochila') }).click();
  await expect(taskCard(page, 'Arrumar a mochila')).toContainText(text.paused);

  // The other tab still holds the version it read.
  await taskCard(other, 'Arrumar a mochila').getByRole('button', { name: text.cancelTask('Arrumar a mochila') }).click();
  const dialog = other.getByRole('dialog');
  await dialog.getByRole('button', { name: text.confirmCancel }).click();
  await expect(dialog.getByRole('alert')).toContainText(/Ana Teste mudou esta tarefa às \d{2}:\d{2}\./);
  await expect(dialog.getByRole('alert')).toContainText(text.reloaded);
  // The list behind the dialog was reloaded: the task shows as paused.
  await expect(taskCard(other, 'Arrumar a mochila')).toContainText(text.paused);
  await dialog.getByRole('button', { name: text.keepTask }).click();
  await expect(dialog).toBeHidden();
});

test('a family without children sees the empty state with the link to add one', async ({ page }) => {
  await signUpNewGuardian(page, 'Bia Teste');
  await (await guardianSession(page)).createFamily('Família Vazia', 'Bia Teste');
  await page.goto('/tasks');
  const main = currentPage(page);
  await expect(main.getByRole('heading', { name: text.noChildrenTitle })).toBeVisible();
  await main.getByRole('link', { name: text.addChild }).click();
  await expect(page).toHaveURL(/\/children\/new$/);
});
