// The confirmation queue (B4-1): a guardian confirms one item, sees one confirmed elsewhere leave by
// itself (B4-2, Realtime), confirms a selection, and asks for a revision with a note. The "already
// confirmed" answer of a batch is covered by the stories and the integration tests (with Realtime,
// the item leaves before it can be selected). The awaiting states come
// from the occurrence-states fixture (the local database only); what is checked is read through the
// app, and the revision through the guardian's own session.
import { expect, test } from '@playwright/test';
import { todayIn } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';
import { setOccurrenceStates } from './fixtures/occurrence-states';
import { guardianSession } from './guardian-session';
import { expectAccessible } from './support-axe';
import { currentPage, signUpNewGuardian } from './support';

const text = messages.confirmations;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const NOTE = 'Faltou guardar o carrinho.';

test('confirms one, sees one confirmed elsewhere leave, confirms a selection, and asks for a revision', async ({ page }) => {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const lia = await session.addChild('Lia Teste', 9, 'gold');
  const task = (title: string, timeOfDay: string) =>
    session.saveTask({ childId: lia.id, title, icon: 'star', category: 'home', daysOfWeek: EVERY_DAY, timeOfDay, needsConfirmation: true, crystals: 10 });
  const teeth = await task('Escovar os dentes', '08:00');
  const backpack = await task('Arrumar a mochila', '09:00');
  const plant = await task('Regar a planta', '10:00');
  const toys = await task('Guardar os brinquedos', '11:00');
  // The family's timezone, as createFamily sets it.
  const today = todayIn('America/Sao_Paulo');
  for (const { id } of [teeth, backpack, plant, toys]) await setOccurrenceStates(id, [{ day: today, status: 'awaiting_confirmation' }]);
  await session.warmUpRealtime(lia.id);

  // From the dashboard: "Ver confirmações" says how many wait.
  await page.goto('/dashboard');
  const main = currentPage(page);
  await main.getByRole('link', { name: /Ver confirmações.*4 aguardando/ }).click();
  await expect(page).toHaveURL(/\/confirmations$/);
  await expect(main.getByRole('heading', { level: 1, name: text.title })).toBeVisible();
  await expect(main.getByRole('heading', { level: 2, name: /Lia Teste/ })).toContainText(text.childCount(4));
  await expectAccessible(page, '/confirmations');

  // One click: the result in the live region, the item leaves, the focus goes to the next one.
  await main.getByRole('button', { name: text.confirmItem('Escovar os dentes') }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Confirmada: Escovar os dentes.' })).toBeVisible();
  await expect(main.getByRole('checkbox', { name: 'Escovar os dentes' })).toHaveCount(0);
  await expect(main.getByRole('button', { name: text.confirmItem('Arrumar a mochila') })).toBeFocused();

  // "Regar a planta" is confirmed elsewhere (another tab) while this screen shows it: with the family's
  // channel (B4-2), it leaves this queue by itself, and the live region says why.
  await session.approveOccurrence((await session.occurrenceOf(plant, today)).id);
  await expect(main.getByRole('checkbox', { name: 'Regar a planta' })).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('status').filter({ hasText: text.left.approvedByMe('Regar a planta') })).toBeVisible();
  await main.getByRole('checkbox', { name: 'Arrumar a mochila' }).check();
  await expect(main.getByText(text.selectedCount(1))).toBeVisible();
  await main.getByRole('button', { name: text.confirmSelected }).click();
  await expect(page.getByRole('status').filter({ hasText: '1 confirmada.' })).toBeVisible();
  await expect(main.getByRole('checkbox', { name: 'Arrumar a mochila' })).toHaveCount(0);
  await expect(main.getByRole('checkbox', { name: text.selectAll })).toBeFocused();

  // "Pedir revisão": the note goes with the task back to the child, as "Vamos ajustar?".
  await main.getByRole('button', { name: text.requestRevisionItem('Guardar os brinquedos') }).click();
  const dialog = page.getByRole('dialog', { name: text.revision.title });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: text.revision.submit }).click();
  await expect(dialog.getByText(text.revision.noteRequired)).toBeVisible();
  await dialog.getByRole('textbox', { name: text.revision.noteLabel }).fill(NOTE);
  await dialog.getByRole('button', { name: text.revision.submit }).click();
  await expect(page.getByRole('status').filter({ hasText: text.revision.sent('Guardar os brinquedos', 'Lia Teste') })).toBeVisible();
  await expect(dialog).toBeHidden();

  // Nothing left: the empty state.
  await expect(main.getByRole('heading', { name: text.emptyTitle })).toBeVisible();
  expect(await session.occurrenceOf(toys, today)).toMatchObject({ status: 'in_review', revisionNote: NOTE });
  expect((await session.occurrenceOf(backpack, today)).status).toBe('done');
});
