// Correcting an approval (B4-3): on the week board, "Corrigir" shows only inside the 24h window,
// with the time left. The guardian approves a task, corrects it with a note, and the task goes back
// to the child in review with that note (read through the guardian's own session; the phone's
// "Vamos ajustar?" is covered by the mobile tests). A task done 25 hours ago (written with the
// occurrence-states fixture, the local database only) has no button.
import { expect, test } from '@playwright/test';
import { todayIn } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';
import { setOccurrenceStates } from './fixtures/occurrence-states';
import { guardianSession } from './guardian-session';
import { expectAccessible } from './support-axe';
import { currentPage, signUpNewGuardian } from './support';

const text = messages.correction;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const NOTE = 'Faltou guardar o estojo.';
const HOUR = 3_600_000;

test('corrects an approval inside the window; outside it there is no "Corrigir"', async ({ page }) => {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const lia = await session.addChild('Lia Teste', 9, 'gold');
  const backpack = await session.saveTask({
    childId: lia.id,
    title: 'Arrumar a mochila',
    icon: 'backpack',
    category: 'school',
    daysOfWeek: EVERY_DAY,
    timeOfDay: '08:00',
    needsConfirmation: true,
    crystals: 10,
  });
  const plant = await session.saveTask({
    childId: lia.id,
    title: 'Regar a planta',
    icon: 'star',
    category: 'home',
    daysOfWeek: EVERY_DAY,
    timeOfDay: '09:00',
    crystals: 5,
  });
  // The family's timezone, as createFamily sets it.
  const today = todayIn('America/Sao_Paulo');
  // Approved now (the credit goes to Lia); the plant done 25 hours ago: the window closed.
  await setOccurrenceStates(backpack.id, [{ day: today, status: 'awaiting_confirmation' }]);
  await session.approveOccurrence((await session.occurrenceOf(backpack, today)).id);
  await setOccurrenceStates(plant.id, [{ day: today, status: 'done', doneAt: new Date(Date.now() - 25 * HOUR).toISOString() }]);
  await session.warmUpRealtime(lia.id);

  await page.goto('/dashboard');
  const main = currentPage(page);
  const correctBackpack = main.getByRole('button', { name: /^Corrigir\s?Arrumar a mochila$/ });
  await expect(correctBackpack).toBeVisible();
  // Just approved: 24 h left (now is read to the minute), or 23 h if a minute turned meanwhile.
  await expect(main.getByText(new RegExp(`^(${text.timeLeft(24 * 60)}|${text.timeLeft(23 * 60)})$`))).toBeVisible();
  // Today's entry (the days after it list it as planned).
  await expect(main.getByText('Regar a planta').first()).toBeVisible();
  await expect(main.getByRole('button', { name: /^Corrigir\s?Regar a planta$/ })).toHaveCount(0);

  // The dialog says what happens in plain words; the note is required.
  await correctBackpack.click();
  const dialog = page.getByRole('dialog', { name: text.title });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(text.preview.whole(10, 'Lia Teste'))).toBeVisible();
  await expectAccessible(page, '/dashboard (Corrigir a aprovação)');
  await dialog.getByRole('button', { name: text.submit }).click();
  await expect(dialog.getByText(text.noteRequired)).toBeVisible();
  await dialog.getByRole('textbox', { name: text.noteLabel }).fill(NOTE);
  await dialog.getByRole('button', { name: text.submit }).click();

  // The Toast says the result; the task is back to Lia, in review, with the note.
  await expect(page.getByRole('status').filter({ hasText: text.done.whole('Arrumar a mochila', 'Lia Teste', 10) })).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(correctBackpack).toHaveCount(0);
  expect(await session.occurrenceOf(backpack, today)).toMatchObject({ status: 'in_review', revisionNote: NOTE, correctionCount: 1 });
});
