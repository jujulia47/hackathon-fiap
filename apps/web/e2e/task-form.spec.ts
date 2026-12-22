import { addDays } from '@hackathon/core';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';
import { guardianSession } from './guardian-session';
import { currentPage, signUpNewGuardian } from './support';

const text = messages.taskForm;
const list = messages.tasks;
const catalog = messages.taskCatalog;

/** Ana's family with Lia; returns Lia and the session to write data as Ana. */
async function familyWithLia(page: Page) {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const lia = await session.addChild('Lia Teste', 9, 'gold');
  return { session, lia };
}

const todayInSaoPaulo = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

const taskCard = (page: Page, title: string) =>
  currentPage(page).getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2, name: title, exact: true }) });

/** Picks a tile (icon or category) by clicking it, as a person does: its radio is visually hidden. */
async function pickTile(main: Locator, group: string, option: string) {
  const radios = main.getByRole('radiogroup', { name: group });
  await radios.locator('label').filter({ hasText: option }).click();
  await expect(radios.getByRole('radio', { name: option })).toBeChecked();
}

async function openNewTask(page: Page) {
  await page.goto('/tasks');
  await currentPage(page).getByRole('link', { name: list.newTask }).click();
  await expect(currentPage(page).getByRole('heading', { level: 1, name: text.newTitle })).toBeVisible();
  // First step: from the catalog or from scratch; these tests write the task themselves.
  await currentPage(page).getByRole('button', { name: new RegExp(`^${catalog.fromScratch} `) }).click();
  return currentPage(page);
}

test('creates a recurring task with 3 steps and adjusted skills; the list describes its schedule', async ({ page }) => {
  const { lia } = await familyWithLia(page);
  const main = await openNewTask(page);
  // Lia is the only child: already chosen.
  await expect(main.getByRole('combobox', { name: text.child })).toHaveValue(lia.id);

  await main.getByRole('textbox', { name: text.title, exact: true }).fill('  Arrumar   a mochila ');
  await pickTile(main, text.icon, text.iconNames.backpack);
  await pickTile(main, text.category, list.categories.school);
  for (const step of ['Separar os cadernos', 'Guardar o estojo', 'Fechar o zíper']) {
    await main.getByRole('button', { name: text.addStep }).click();
    await page.keyboard.type(step);
  }
  await expect(main.getByText(text.stepsCount(3, 10))).toBeVisible();
  const days = main.getByRole('group', { name: text.days });
  for (const day of ['Segunda', 'Quarta', 'Sexta']) await days.getByRole('checkbox', { name: day }).check();
  await main.getByLabel(text.timeOfDay, { exact: true }).fill('18:30');
  await expect(main.getByText('Seg, Qua e Sex às 18:30')).toBeVisible();

  await expect(main.getByText(text.skillsByCategory('Escola e estudos'))).toBeVisible();
  await main.getByRole('button', { name: text.skillsToggle }).click();
  await main.getByRole('checkbox', { name: 'Organização' }).check();
  await main.getByRole('radiogroup', { name: text.primarySkill }).getByRole('radio', { name: 'Organização' }).check();

  await main.getByRole('button', { name: text.submitCreate }).click();
  await expect(page).toHaveURL(new RegExp(`/tasks\\?child=${lia.id}$`));
  await expect(page.getByText(text.created).first()).toBeVisible();
  const card = taskCard(page, 'Arrumar a mochila');
  await expect(card).toContainText('Seg, Qua e Sex às 18:30');
  await expect(card).toContainText(list.categories.school);
  // The primary skill chosen, not the category's.
  await expect(card).toContainText('Organização');

  // The steps and skills were saved as sent.
  await card.getByRole('link', { name: list.editTask('Arrumar a mochila') }).click();
  const form = currentPage(page);
  await expect(form.getByRole('textbox', { name: text.step(3) })).toHaveValue('Fechar o zíper');
  await expect(form.getByText(text.skillsChosen('Organização', 1))).toBeVisible();
});

test('creates a one-off task for 3 days from now', async ({ page }) => {
  await familyWithLia(page);
  const main = await openNewTask(page);
  await main.getByRole('textbox', { name: text.title, exact: true }).fill('Levar o livro da biblioteca');
  await pickTile(main, text.icon, text.iconNames.book);
  await pickTile(main, text.category, list.categories.school);
  await main.getByRole('radio', { name: text.repeatOptions.once }).check();
  const due = addDays(todayInSaoPaulo(), 3);
  await main.getByLabel(text.dueDate, { exact: true }).fill(due);
  await main.getByLabel(text.timeOfDay, { exact: true }).fill('09:00');
  const [year, month, day] = due.split('-');
  const sameYear = year === todayInSaoPaulo().slice(0, 4);
  const expected = `Única · ${day}/${month}${sameYear ? '' : `/${year}`} às 09:00`;
  await expect(main.getByText(expected)).toBeVisible();
  await main.getByRole('button', { name: text.submitCreate }).click();
  await expect(taskCard(page, 'Levar o livro da biblioteca')).toContainText(expected);
});

test('errors: empty title, no day and a past date, with the focus on the first', async ({ page }) => {
  await familyWithLia(page);
  const main = await openNewTask(page);
  await main.getByRole('button', { name: text.submitCreate }).click();
  const summary = main.getByRole('alert').filter({ hasText: messages.ui.errorSummaryTitle });
  await expect(summary).toContainText(text.errors.titleRequired);
  await expect(summary).toContainText(text.errors.iconRequired);
  await expect(summary).toContainText(text.errors.daysRequired);
  await expect(main.getByRole('textbox', { name: text.title, exact: true })).toBeFocused();

  await main.getByRole('textbox', { name: text.title, exact: true }).fill('Regar as plantas');
  await pickTile(main, text.icon, text.iconNames.plant);
  await pickTile(main, text.category, list.categories.home);
  await main.getByRole('radio', { name: text.repeatOptions.once }).check();
  await main.getByLabel(text.dueDate, { exact: true }).fill(addDays(todayInSaoPaulo(), -1));
  await main.getByRole('button', { name: text.submitCreate }).click();
  await expect(summary).toContainText(text.errors.dueDateInPast);
  await expect(main.getByLabel(text.dueDate, { exact: true })).toBeFocused();
  await expect(page).toHaveURL(/\/tasks\/new/);
});

test('edits the time; the list shows the new one', async ({ page }) => {
  const { session, lia } = await familyWithLia(page);
  await session.saveTask({ childId: lia.id, title: 'Escovar os dentes', icon: 'tooth', category: 'self_care', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], timeOfDay: '20:00' });
  await page.goto('/tasks');
  await taskCard(page, 'Escovar os dentes').getByRole('link', { name: list.editTask('Escovar os dentes') }).click();
  const main = currentPage(page);
  await expect(main.getByRole('heading', { level: 1, name: text.editTitle('Escovar os dentes') })).toBeVisible();
  await expect(main.getByText(text.pastUnchanged)).toBeVisible();
  await main.getByLabel(text.timeOfDay, { exact: true }).fill('19:30');
  await main.getByRole('button', { name: text.submitSave }).click();
  await expect(page).toHaveURL(/\/tasks$/);
  await expect(page.getByText(text.saved).first()).toBeVisible();
  await expect(taskCard(page, 'Escovar os dentes')).toContainText('Todos os dias às 19:30');
});

test('version conflict: saved in one tab, the other shows what changed; "Usar a versão atual" reloads', async ({ page, context }) => {
  const { session, lia } = await familyWithLia(page);
  const task = await session.saveTask({
    childId: lia.id,
    title: 'Arrumar a cama',
    icon: 'bed',
    category: 'home',
    crystals: 3,
    daysOfWeek: [1, 2, 3, 4, 5],
    timeOfDay: '07:00',
  });
  await page.goto(`/tasks/${task.id}`);
  const other = await context.newPage();
  await other.goto(`/tasks/${task.id}`);
  const first = currentPage(page);
  const second = currentPage(other);
  await expect(second.getByRole('spinbutton', { name: text.crystals })).toHaveValue('3');

  await first.getByRole('spinbutton', { name: text.crystals }).fill('20');
  await first.getByRole('button', { name: text.submitSave }).click();
  await expect(page).toHaveURL(/\/tasks$/);

  await second.getByRole('textbox', { name: text.title, exact: true }).fill('Arrumar a cama cedo');
  await second.getByRole('button', { name: text.submitSave }).click();
  const conflict = second.getByRole('alert').filter({ hasText: text.conflict.changesTitle });
  await expect(conflict).toContainText(/Ana Teste mudou esta tarefa às \d{2}:\d{2}/);
  await expect(conflict.getByRole('listitem')).toHaveText(['Cristais: 3 → 20']);
  await expect(conflict).toBeFocused();

  await conflict.getByRole('button', { name: text.conflict.useCurrent }).click();
  await expect(second.getByRole('spinbutton', { name: text.crystals })).toHaveValue('20');
  await expect(second.getByRole('textbox', { name: text.title, exact: true })).toHaveValue('Arrumar a cama');
  await expect(second.getByRole('alert').filter({ hasText: text.conflict.changesTitle })).toHaveCount(0);
});

test('leaving with changes asks first: "Cancelar" and the browser back button', async ({ page }) => {
  await familyWithLia(page);
  const main = await openNewTask(page);
  await main.getByRole('textbox', { name: text.title, exact: true }).fill('Arrumar');

  await main.getByRole('link', { name: text.cancel }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveAccessibleName(text.leave.title);
  await dialog.getByRole('button', { name: text.leave.stay }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/tasks\/new/);
  await expect(main.getByRole('textbox', { name: text.title, exact: true })).toHaveValue('Arrumar');

  await page.goBack();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: text.leave.confirm }).click();
  await expect(page).toHaveURL(/\/tasks$/);
  await expect(currentPage(page).getByRole('heading', { level: 1, name: list.title })).toBeVisible();

  // Back on the form: a fresh start, not the abandoned draft.
  await currentPage(page).getByRole('link', { name: list.newTask }).click();
  await expect(currentPage(page).getByRole('heading', { level: 2, name: catalog.startTitle })).toBeVisible();
  await currentPage(page).getByRole('button', { name: new RegExp(`^${catalog.fromScratch} `) }).click();
  await expect(currentPage(page).getByRole('textbox', { name: text.title, exact: true })).toHaveValue('');
});

test('a canceled task opens without the form', async ({ page }) => {
  const { session, lia } = await familyWithLia(page);
  const task = await session.saveTask({ childId: lia.id, title: 'Tarefa antiga', icon: 'ball', category: 'leisure', daysOfWeek: [6], timeOfDay: '10:00' });
  await page.goto('/tasks');
  await taskCard(page, 'Tarefa antiga').getByRole('button', { name: list.cancelTask('Tarefa antiga') }).click();
  await page.getByRole('dialog').getByRole('button', { name: list.confirmCancel }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.goto(`/tasks/${task.id}`);
  const main = currentPage(page);
  await expect(main.getByText(text.canceledTitle)).toBeVisible();
  await expect(main.getByText(text.canceledDescription)).toBeVisible();
  await expect(main.getByRole('button', { name: text.submitSave })).toHaveCount(0);
});
