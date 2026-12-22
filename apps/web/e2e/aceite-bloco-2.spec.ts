// Acceptance of block 2: the whole script of the class in one test, for the video and the evaluator's
// guide. Everything goes through the screens, as a person does; nothing is prepared behind them.
//
//  1. Ana creates her account and her family.
//  2. She adds two children: Lia (9, child mode) and Teo (14, teen mode).
//  3. She invites Bruno, who opens the link in his own browser, creates his account and joins.
//  4. She creates a recurring task for each child: one from the catalog (Lia), one from scratch (Teo).
//  5. The week's dashboard shows both: today's as "A fazer", the next days as "Planejada".
import { addDays, weekStartOf } from '@hackathon/core';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { dayTitle } from '@/features/dashboard/lib/week-labels';
import { todayIn } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';
import { addChild, createFamily, currentPage, fillSignUp, goTo, pickColor, signUpNewGuardian } from './support';

const form = messages.taskForm;
const catalog = messages.taskCatalog;
const board = messages.dashboard;

/** Picks a tile (icon or category) by clicking its label: the radio is visually hidden. */
async function pickTile(main: Locator, group: string, option: string) {
  const radios = main.getByRole('radiogroup', { name: group });
  await radios.locator('label').filter({ hasText: option }).click();
  await expect(radios.getByRole('radio', { name: option })).toBeChecked();
}

/** The card of a day on the dashboard ("Ter, 22/12", with "Hoje" in its title when it is today). */
const dayCard = (main: Locator, date: string) => main.getByRole('region', { name: new RegExp(`^${dayTitle(date)}`) });

/** The entry of a task in a day card. */
const entry = (card: Locator, title: string) => card.getByRole('listitem').filter({ hasText: title });

async function openNewTask(page: Page) {
  await goTo(page, 'tasks');
  await currentPage(page).getByRole('link', { name: messages.tasks.newTask }).click();
  await expect(currentPage(page).getByRole('heading', { level: 2, name: catalog.startTitle })).toBeVisible();
  return currentPage(page);
}

test('block 2 acceptance: guardian, two children, a second guardian, two tasks and the week', async ({ page, browser }) => {
  const main = currentPage(page);

  // 1. The guardian and the family.
  await signUpNewGuardian(page, 'Ana Teste');
  await createFamily(page, 'Família Teste', 'Ana Teste');

  // 2. Two children: the mode follows the age.
  await addChild(page, 'Lia Teste', 9, messages.ui.avatarColors.gold, 'child');
  await main.getByRole('button', { name: messages.onboarding.children.addAnother }).click();
  await addChild(page, 'Teo Teste', 14, messages.ui.avatarColors.plum, 'teen');
  await main.getByRole('link', { name: messages.onboarding.children.finish }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  // 3. Ana invites Bruno; he joins from the link, in a browser of his own.
  await goTo(page, 'family');
  await main.getByRole('button', { name: messages.family.invite }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: messages.inviteDialog.name }).fill('Bruno Teste');
  await dialog.getByRole('button', { name: messages.inviteDialog.submit }).click();
  const link = await dialog.getByRole('textbox', { name: messages.inviteDialog.link }).inputValue();
  await dialog.getByRole('button', { name: messages.inviteDialog.done }).click();

  const brunoContext = await browser.newContext();
  const bruno = await brunoContext.newPage();
  await bruno.goto(link);
  await currentPage(bruno).getByRole('link', { name: messages.invitePage.signUp }).click();
  await fillSignUp(bruno, 'Bruno Teste');
  await expect(bruno).toHaveURL(/\/onboarding\/invite$/);
  const brunoMain = currentPage(bruno);
  await brunoMain.getByRole('textbox', { name: messages.onboarding.invite.yourName, exact: true }).fill('Bruno Teste');
  await pickColor(brunoMain, messages.ui.avatarColors.dusk);
  await brunoMain.getByRole('button', { name: messages.onboarding.invite.submit }).click();
  await expect(bruno).toHaveURL(/\/dashboard$/);
  await expect(brunoMain.getByRole('heading', { level: 1, name: board.greeting('Bruno Teste') })).toBeVisible();
  await brunoContext.close();

  await page.reload();
  await expect(main.getByRole('region', { name: messages.family.guardiansTitle })).toContainText('Bruno Teste');

  // 4a. Lia: "Preparar a mochila" from the catalog, every day.
  let newTask = await openNewTask(page);
  await newTask.getByRole('combobox', { name: form.child }).selectOption({ label: 'Lia Teste' });
  await newTask.getByRole('button', { name: new RegExp(`^${catalog.fromCatalog} `) }).click();
  await newTask.getByRole('button', { name: /^Preparar a mochila \d/ }).click();
  await expect(newTask.getByText(catalog.origin('Preparar a mochila'))).toBeVisible();
  await newTask.getByRole('button', { name: form.shortcutNames.everyDay }).click();
  await newTask.getByRole('button', { name: form.submitCreate }).click();
  await expect(page).toHaveURL(/\/tasks\?child=/);
  await expect(page.getByText(form.created).first()).toBeVisible();

  // 4b. Teo: a task from scratch, every day.
  newTask = await openNewTask(page);
  await newTask.getByRole('combobox', { name: form.child }).selectOption({ label: 'Teo Teste' });
  await newTask.getByRole('button', { name: new RegExp(`^${catalog.fromScratch} `) }).click();
  await newTask.getByRole('textbox', { name: form.title, exact: true }).fill('Estudar violão');
  await pickTile(newTask, form.icon, form.iconNames.ball);
  await pickTile(newTask, form.category, messages.tasks.categories.leisure);
  await newTask.getByRole('button', { name: form.shortcutNames.everyDay }).click();
  await newTask.getByLabel(form.timeOfDay, { exact: true }).fill('19:00');
  await newTask.getByRole('button', { name: form.submitCreate }).click();
  await expect(page).toHaveURL(/\/tasks\?child=/);

  // 5. The week's dashboard: both tasks today, "A fazer"; the next days "Planejada".
  await goTo(page, 'dashboard');
  const today = todayIn('America/Sao_Paulo');
  const todayCard = dayCard(main, today);
  await expect(todayCard).toContainText(board.today);
  for (const title of ['Preparar a mochila', 'Estudar violão']) {
    await expect(entry(todayCard, title)).toContainText(messages.occurrenceStatus.todo);
  }
  await expect(main.locator('dl > div').filter({ hasText: board.summary.pending }).locator('dd')).toHaveText('2');

  // Tomorrow: in this week, or the next one when today is Sunday.
  const tomorrow = addDays(today, 1);
  if (weekStartOf(tomorrow) !== weekStartOf(today)) await main.getByRole('button', { name: board.nextWeek }).click();
  const tomorrowCard = dayCard(main, tomorrow);
  for (const title of ['Preparar a mochila', 'Estudar violão']) {
    await expect(entry(tomorrowCard, title)).toContainText(board.planned);
  }

  // Each child's tab shows only their task.
  await main.getByRole('tab', { name: 'Teo Teste' }).click();
  await expect(entry(dayCard(main, tomorrow), 'Estudar violão')).toContainText(board.planned);
  await expect(main.getByText('Preparar a mochila')).toHaveCount(0);
});
