import { expect, test, type Locator, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';
import { guardianSession } from './guardian-session';
import { currentPage, signUpNewGuardian } from './support';

const text = messages.taskForm;
const list = messages.tasks;
const catalog = messages.taskCatalog;

const taskCard = (page: Page, title: string) =>
  currentPage(page).getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2, name: title, exact: true }) });

// The buttons are named by their title and then their details ("Preparar a mochila 4 etapas, 10 cristais").
const startButton = (main: Locator, name: string) => main.getByRole('button', { name: new RegExp(`^${name} `) });
const itemButton = (main: Locator, title: string) => main.getByRole('button', { name: new RegExp(`^${title} \\d`) });

async function openNewTask(page: Page) {
  await page.goto('/tasks');
  await currentPage(page).getByRole('link', { name: list.newTask }).click();
  await expect(currentPage(page).getByRole('heading', { level: 2, name: catalog.startTitle })).toBeVisible();
  return currentPage(page);
}

/** After saving: the edit form shows the skills that were saved, primary and secondary. */
async function expectSavedSkills(page: Page, title: string, primary: string, secondary: string) {
  await taskCard(page, title).getByRole('link', { name: list.editTask(title) }).click();
  const form = currentPage(page);
  await expect(form.getByText(text.skillsChosen(primary, 1))).toBeVisible();
  await form.getByRole('button', { name: text.skillsToggle }).click();
  await expect(form.getByRole('checkbox', { name: secondary })).toBeChecked();
  await expect(form.getByRole('radiogroup', { name: text.primarySkill }).getByRole('radio', { name: primary })).toBeChecked();
}

test('"Preparar a mochila" from the catalog for a child: the guardian picks the days and saves', async ({ page }) => {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const lia = await session.addChild('Lia Teste', 9, 'gold');

  const main = await openNewTask(page);
  // Lia is the only child: no question about who.
  await expect(main.getByRole('combobox', { name: text.child })).toHaveCount(0);
  await startButton(main, catalog.fromCatalog).click();
  await expect(main.getByRole('heading', { level: 2, name: catalog.catalogTitle('Lia Teste') })).toBeFocused();
  await expect(main.getByRole('heading', { level: 3, name: 'Dinheiro' })).toHaveCount(0);

  await main.getByRole('searchbox', { name: catalog.search }).fill('mochila');
  await expect(main.getByText(catalog.results(1))).toBeAttached();
  await itemButton(main, 'Preparar a mochila').click();

  await expect(main.getByText(catalog.origin('Preparar a mochila'))).toBeVisible();
  await expect(main.getByRole('textbox', { name: text.title, exact: true })).toHaveValue('Preparar a mochila');
  await expect(main.getByRole('textbox', { name: text.step(4) })).toHaveValue('Deixar a mochila perto da porta');
  const days = main.getByRole('group', { name: text.days });
  for (const day of await days.getByRole('checkbox').all()) await expect(day).not.toBeChecked();
  for (const day of ['Segunda', 'Terça', 'Quarta', 'Quinta']) await days.getByRole('checkbox', { name: day }).check();

  await main.getByRole('button', { name: text.submitCreate }).click();
  await expect(page).toHaveURL(new RegExp(`/tasks\\?child=${lia.id}$`));
  const card = taskCard(page, 'Preparar a mochila');
  await expect(card).toContainText('Seg, Ter, Qua e Qui às 20:00');
  await expect(card).toContainText(list.categories.school);
  // The primary skill of the item, not the category's.
  await expect(card).toContainText('Organização');

  await expectSavedSkills(page, 'Preparar a mochila', 'Organização', 'Escola e estudos');
});

test('a teen gets the teen catalog; switching child to another mode goes back to the list', async ({ page }) => {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  await session.addChild('Lia Teste', 9, 'gold');
  const teo = await session.addChild('Teo Teste', 15, 'dusk');

  const main = await openNewTask(page);
  // Two children: the first step asks who.
  await main.getByRole('combobox', { name: text.child }).selectOption({ label: 'Lia Teste' });
  await startButton(main, catalog.fromCatalog).click();
  await itemButton(main, 'Pôr a mesa').click();

  // Teo is a teen: "Pôr a mesa" is not in his catalog.
  await main.getByRole('combobox', { name: text.child }).selectOption({ label: 'Teo Teste' });
  await expect(main.getByText(catalog.modeChanged('Pôr a mesa', 'Teo Teste'))).toBeVisible();
  await expect(main.getByRole('heading', { level: 2, name: catalog.catalogTitle('Teo Teste') })).toBeVisible();
  await expect(main.getByRole('heading', { level: 3, name: 'Dinheiro' })).toBeVisible();

  await itemButton(main, 'Controlar a mesada').click();
  await expect(main.getByText(catalog.origin('Controlar a mesada'))).toBeVisible();
  await expect(main.getByRole('combobox', { name: text.child })).toHaveValue(teo.id);
  await main.getByRole('group', { name: text.days }).getByRole('checkbox', { name: 'Domingo' }).check();
  await main.getByRole('button', { name: text.submitCreate }).click();

  await expect(page).toHaveURL(new RegExp(`/tasks\\?child=${teo.id}$`));
  await expect(taskCard(page, 'Controlar a mesada')).toContainText('Dinheiro');
  await expectSavedSkills(page, 'Controlar a mesada', 'Dinheiro', 'Organização');
});
