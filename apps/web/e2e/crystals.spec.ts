// The crystals (B4-7). Lia's phone (a paired anonymous session with the app's RLS) completes a task
// without confirmation: the phone hears its crystals' channel and reads the new balance, and Ana's
// page, open on Lia's profile, shows it by itself (the family's channel listens to the ledger).
// Then a correction the balance does not cover: Lia spent part of the crystals (a redemption written
// with the local fixture: the store comes in block 5), Ana corrects, and the profile shows the
// reversal and the family's adjustment, explained.
import { expect, test } from '@playwright/test';
import type { ChildDaySubscription } from '@hackathon/core';
import { todayIn } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';
import { addRedemption } from './fixtures/occurrence-states';
import { guardianSession, value } from './guardian-session';
import { phoneSession } from './phone-session';
import { expectAccessible } from './support-axe';
import { currentPage, signUpNewGuardian } from './support';

const text = messages.children.crystals;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const ZONE = 'America/Sao_Paulo';
const LIVE = { timeout: 15_000 };

test('the child completes without confirmation: the balance goes up on the phone and on the web, live', async ({ page }) => {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const lia = await session.addChild('Lia Teste', 9, 'gold');
  const task = await session.saveTask({
    childId: lia.id,
    title: 'Preparar a mochila',
    icon: 'backpack',
    category: 'school',
    daysOfWeek: EVERY_DAY,
    timeOfDay: '23:50',
    crystals: 20,
  });
  const phone = await phoneSession();
  await phone.pair(await session.createPairingCode(lia.id));
  await session.warmUpRealtime(lia.id);
  const occurrence = await session.occurrenceOf(task, todayIn(ZONE));

  await page.goto(`/children/${lia.id}`);
  const main = currentPage(page);
  const section = main.getByRole('region', { name: text.title });
  await expect(section.getByText(text.empty)).toBeVisible();
  await expect(section.getByText('0 cristais', { exact: true })).toBeAttached();

  // The phone listens to its crystals, as "Meus cristais" and the chip of "Meu dia" do.
  let heard = () => {};
  const changed = new Promise<void>((resolve) => (heard = resolve));
  const subscription = await new Promise<ChildDaySubscription>((resolve, reject) => {
    const opened: ChildDaySubscription = phone.crystals.subscribeToCrystals(
      lia.id,
      () => heard(),
      (status) => (status === 'subscribed' ? resolve(opened) : reject(new Error(`channel ${status}`))),
    );
  });
  try {
    value(await phone.occurrences.startOccurrence(occurrence.id));
    value(await phone.occurrences.completeOccurrence(occurrence.id));

    await expect(changed).resolves.toBeUndefined();
    expect(value(await phone.crystals.getCrystalSummary(lia.id))).toEqual({ balance: 20, onTheWay: 0 });
    const [entry] = value(await phone.crystals.listCrystalStatement({ childId: lia.id })).entries;
    expect(entry).toMatchObject({ kind: 'credit', amount: 20, taskTitle: 'Preparar a mochila', author: { kind: 'child', name: 'Lia Teste' } });

    // The web, without a reload.
    await expect(section.getByText('20 cristais', { exact: true })).toBeAttached(LIVE);
    const row = section.locator(`[data-crystal-entry="${entry!.id}"]`);
    await expect(row.getByText('Preparar a mochila')).toBeVisible(LIVE);
    await expect(row.getByText('Concluída por Lia Teste', { exact: false })).toBeVisible();
    await expect(row.getByText('mais 20 cristais')).toBeAttached();
    await expectAccessible(page, '/children/[id] (Cristais)');
  } finally {
    await subscription.unsubscribe();
  }
});

test('a correction the balance does not cover shows the reversal and the family\'s adjustment', async ({ page }) => {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const lia = await session.addChild('Lia Teste', 9, 'gold');
  const task = await session.saveTask({
    childId: lia.id,
    title: 'Lavar a louça',
    icon: 'plate',
    category: 'home',
    daysOfWeek: EVERY_DAY,
    timeOfDay: '23:50',
    crystals: 25,
  });
  const phone = await phoneSession();
  await phone.pair(await session.createPairingCode(lia.id));
  const occurrence = await session.occurrenceOf(task, todayIn(ZONE));
  value(await phone.occurrences.startOccurrence(occurrence.id));
  value(await phone.occurrences.completeOccurrence(occurrence.id));
  // Lia spent 15 of the 25.
  await addRedemption(lia.id, 15, 'Escolher o filme');
  await session.correctOccurrence(occurrence.id, 'Ficou louça na pia.');

  await page.goto(`/children/${lia.id}`);
  const section = currentPage(page).getByRole('region', { name: text.title });
  await expect(section.getByText('0 cristais', { exact: true })).toBeAttached();
  await expect(section.getByText(text.lines.reversal('Lavar a louça'))).toBeVisible();
  await expect(section.getByText(text.lines.absorbed)).toBeVisible();
  await expect(section.getByText(text.absorbedExplanation('Lia', 15))).toBeVisible();
  await expect(section.getByText('Escolher o filme')).toBeVisible();
  // Newest first: the pair, the redemption, the credit.
  const titles = await section.locator('[data-crystal-title]').allTextContents();
  expect(titles).toEqual([text.lines.reversal('Lavar a louça'), text.lines.absorbed, 'Escolher o filme', 'Lavar a louça']);
  await expectAccessible(page, '/children/[id] (Cristais com ajuste)');
});
