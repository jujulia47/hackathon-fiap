// Acceptance of block 4 (web → phone → web, the whole journey), in one test, for the video and the
// evaluator's guide. Two web sessions (Ana and Bruno, each in a browser of their own) go through the
// screens; the phone is an anonymous user of @hackathon/infrastructure paired with a code (ADR-018),
// on the same repositories as the phone's screens. No secret key, except in the local fixture that
// writes a store redemption (block 5 is not built yet).
//
//  1. Ana creates, through the web, a recurring task with a guardian's check and an "Escolha 1 de 3"
//     group (the options are tasks Lia already has).
//  2. The phone chooses an option, postpones the task once (the second is refused), starts it, asks
//     for help and completes it.
//  3. Ana's web sees the alert and the queue without reloading, marks the help as attended and asks
//     for a revision with a note; the phone adjusts and sends it again.
//  4. Bruno, invited through the existing flow, confirms a selection; Ana, who had selected the same
//     task in a tab that did not hear it leave, is told "já tinha sido confirmada por Bruno".
//  5. The crystals come in once in the statement (web and phone); a correction inside 24h reverses
//     them and shows the family's adjustment.
//
// The clock: the only action that reads it is the postpone (a time after now, on the same day). The
// test asks for the middle of what is left of the day in São Paulo, not for a fixed time or the
// phone's suggestions (rounded steps, which run out before midnight), and the limit is checked before the time, so the
// refusal does not depend on the hour. The correction window counts from the approval, made in the
// test; the redemption comes from the fixture.
import { instantAt } from '@hackathon/core';
import { expect, test, type Browser, type Locator } from '@playwright/test';
import { todayIn } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';
import { addRedemption } from './fixtures/occurrence-states';
import { withoutRealtime } from './fixtures/without-realtime';
import { guardianSession, value } from './guardian-session';
import { phoneSession } from './phone-session';
import { currentPage, pickColor, signUpNewGuardian } from './support';

const form = messages.taskForm;
const groups = messages.choiceGroups;
const alerts = messages.alerts;
const queue = messages.confirmations;
const crystals = messages.children.crystals;
const correction = messages.correction;
const ZONE = 'America/Sao_Paulo';
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
// A change goes through the database, Realtime, the tag's invalidation and a new read.
const LIVE = { timeout: 15_000 };
const TASK = 'Arrumar a mochila';
const OPTIONS = ['Regar as plantas', 'Pôr a mesa', 'Guardar os brinquedos'] as const;
const CHOSEN = 'Pôr a mesa';
const REVISION_NOTE = 'Faltou guardar o estojo.';
const CORRECTION_NOTE = 'O estojo ficou na mesa de novo.';

/** Picks a tile or chip by clicking its label: the radio is visually hidden. */
async function pickTile(main: Locator, group: string, option: string) {
  const radios = main.getByRole('radiogroup', { name: group });
  await radios.locator('label').filter({ hasText: option }).click();
  await expect(radios.getByRole('radio', { name: option })).toBeChecked();
}

/** "1 já tinha sido confirmada por Bruno Teste às 14h05.", whatever the time. */
function alreadyBy(name: string) {
  const escaped = queue.result.alreadyBy(name, '00h00').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(escaped.replace('00h00', '\\d{2}h\\d{2}'));
}

/** A second guardian, in a browser of their own, who accepts the invite through the screens. */
async function invitedGuardian(browser: Browser, code: string, name: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await signUpNewGuardian(page, name);
  // Signed in without a family, the link goes straight to the filled invite form.
  await page.goto(`/invite#code=${code.replace('-', '')}`);
  await expect(page).toHaveURL(/\/onboarding\/invite$/);
  const main = currentPage(page);
  await main.getByRole('textbox', { name: messages.onboarding.invite.yourName, exact: true }).fill(name);
  await pickColor(main, messages.ui.avatarColors.dusk);
  await main.getByRole('button', { name: messages.onboarding.invite.submit }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  return { context, page };
}

test('block 4 acceptance: web → phone → web, with two guardians, the crystals and a correction', async ({ browser, page }) => {
  test.setTimeout(180_000);
  const today = todayIn(ZONE);
  const endOfDay = instantAt(today, { hour: 23, minute: 59 }, ZONE).getTime();
  test.skip(endOfDay - Date.now() < 120_000, 'the last two minutes of the day in São Paulo: no time left to postpone to');
  const main = currentPage(page);

  // Ana, her family and Lia; the three tasks the group will offer (one of them with a check).
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const lia = await session.addChild('Lia Teste', 9, 'gold');
  for (const title of OPTIONS) {
    await session.saveTask({
      childId: lia.id,
      title,
      icon: 'star',
      category: 'home',
      daysOfWeek: EVERY_DAY,
      timeOfDay: '08:00',
      needsConfirmation: title === CHOSEN,
      crystals: 5,
    });
  }
  const phone = await phoneSession();
  await phone.pair(await session.createPairingCode(lia.id));
  await session.warmUpRealtime(lia.id);

  // 1a. Ana creates the recurring task, every day, with a check, through the form.
  await page.goto(`/tasks/new?child=${lia.id}`);
  await main.getByRole('button', { name: new RegExp(`^${messages.taskCatalog.fromScratch} `) }).click();
  await main.getByRole('textbox', { name: form.title, exact: true }).fill(TASK);
  await pickTile(main, form.icon, form.iconNames.backpack);
  await pickTile(main, form.category, messages.tasks.categories.school);
  const days = main.getByRole('group', { name: form.days });
  for (const day of EVERY_DAY) await days.getByRole('checkbox', { name: form.dayNames[day] }).check();
  await main.getByLabel(form.timeOfDay, { exact: true }).fill('23:50');
  await main.getByRole('spinbutton', { name: form.crystals }).fill('10');
  const check = main.getByRole('switch', { name: form.needsConfirmation });
  await check.click();
  await expect(check).toBeChecked();
  await main.getByRole('button', { name: form.submitCreate }).click();
  await expect(page.getByText(form.created).first()).toBeVisible();

  // 1b. And the group "Escolha 1 de 3" with the three tasks.
  await page.goto(`/tasks/new?child=${lia.id}`);
  await main.getByRole('button', { name: new RegExp(`^${groups.startTitle}\\s`) }).click();
  const kinds = main.getByRole('radiogroup', { name: groups.kindLegend });
  await kinds.locator('label').filter({ hasText: groups.kinds.one_of_three.label }).click();
  await main.getByRole('textbox', { name: new RegExp(groups.title) }).fill('Ajudar em casa');
  for (const day of EVERY_DAY) await main.getByRole('checkbox', { name: form.dayNames[day] }).check();
  await main.getByLabel(form.timeOfDay).fill('23:00');
  for (const title of OPTIONS) {
    await main.getByRole('combobox', { name: groups.options.existingLabel }).selectOption({ label: title });
    await main.getByRole('button', { name: groups.options.addExisting }).click();
  }
  await main.getByRole('button', { name: groups.create }).click();
  await expect(page.getByRole('status').filter({ hasText: groups.created })).toBeVisible();

  // Ana waits on Alertas, the page open before the phone does anything.
  await page.goto('/alerts');
  const nav = page.getByRole('navigation', { name: messages.appShell.navigation });
  await expect(main.getByRole('heading', { name: alerts.emptyTitle })).toBeVisible();

  // 2. The phone: today's day, with the task and the group.
  const day = value(await phone.occurrences.listOccurrences({ childIds: [lia.id], from: today, to: today }));
  const backpack = day.find((item) => item.task.title === TASK)!;
  const table = day.find((item) => item.task.title === CHOSEN)!;
  expect(backpack).toMatchObject({ status: 'todo', needsConfirmation: true });
  const [choiceDay] = value(await phone.occurrences.listChoiceDays({ childIds: [lia.id], from: today, to: today }));
  expect(choiceDay).toMatchObject({ chosenOccurrenceId: null, group: { kind: 'one_of_three', title: 'Ajudar em casa' } });

  // "Eu escolho": Pôr a mesa; the other two leave the day. Lia does it (it waits for a check too).
  value(await phone.occurrences.chooseOption({ choiceDayId: choiceDay!.id, occurrenceId: table.id }));
  const afterChoice = value(await phone.occurrences.listOccurrences({ childIds: [lia.id], from: today, to: today }));
  expect(afterChoice.filter((item) => item.task.choiceGroupId === choiceDay!.groupId && item.status === 'canceled')).toHaveLength(2);
  value(await phone.occurrences.startOccurrence(table.id));
  expect(value(await phone.occurrences.completeOccurrence(table.id)).status).toBe('awaiting_confirmation');

  // Postpone once: passes; the second is refused (child mode, once a day).
  const later = new Date(Math.floor((Date.now() + endOfDay) / 2)).toISOString();
  const postponed = value(await phone.occurrences.postponeOccurrence({ occurrenceId: backpack.id, newTime: later }));
  expect([postponed.status, postponed.childPostponeCount]).toEqual(['todo', 1]);
  // Another time: the same one again would be a double tap, answered with the same row.
  const evenLater = new Date(Math.floor((Date.parse(later) + endOfDay) / 2)).toISOString();
  const again = await phone.occurrences.postponeOccurrence({ occurrenceId: backpack.id, newTime: evenLater });
  expect(again.ok ? null : again.error).toMatchObject({ kind: 'rule', code: 'postpone_limit_reached' });

  // Starts, asks for help: Ana's page shows the alert by itself.
  value(await phone.occurrences.startOccurrence(backpack.id));
  value(await phone.occurrences.requestHelp({ occurrenceId: backpack.id, stepPosition: null }));
  const help = main.getByRole('listitem').filter({ hasText: alerts.help.line('Lia Teste', TASK) });
  await expect(help).toBeVisible(LIVE);

  // Completes: the menu counts both waiting for a check, without a reload.
  expect(value(await phone.occurrences.completeOccurrence(backpack.id)).status).toBe('awaiting_confirmation');
  const confirmationsLink = nav.getByRole('link', {
    name: new RegExp(`^${messages.appShell.items.confirmations} ?, ${messages.appShell.awaitingConfirmation(2)}$`),
  });
  await expect(confirmationsLink).toBeVisible(LIVE);

  // 3. "Marcar como atendido" reaches the phone.
  await help.getByRole('button', { name: new RegExp(`^${alerts.help.attend}`) }).click();
  await expect(page.getByRole('status').filter({ hasText: alerts.help.attended('Lia Teste') })).toBeVisible();
  await expect(help).toHaveCount(0);
  expect(value(await phone.occurrences.getOccurrence(backpack.id)).helpRequests[0]?.attendedAt).toBeTruthy();

  // The queue, through the menu: both items; "Pedir revisão" on the backpack, with a note.
  await confirmationsLink.click();
  await expect(page).toHaveURL(/\/confirmations$/);
  await expect(main.getByRole('button', { name: queue.confirmItem(CHOSEN) })).toBeVisible();
  await main.getByRole('button', { name: queue.requestRevisionItem(TASK) }).click();
  const revision = page.getByRole('dialog', { name: queue.revision.title });
  await revision.getByRole('textbox', { name: queue.revision.noteLabel }).fill(REVISION_NOTE);
  await revision.getByRole('button', { name: queue.revision.submit }).click();
  await expect(page.getByRole('status').filter({ hasText: queue.revision.sent(TASK, 'Lia Teste') })).toBeVisible();
  await expect(main.getByRole('button', { name: queue.confirmItem(TASK) })).toHaveCount(0);

  // The phone reads "Vamos ajustar?" with the note, adjusts and sends it again: back in Ana's queue by itself.
  expect(value(await phone.occurrences.getOccurrence(backpack.id))).toMatchObject({ status: 'in_review', revisionNote: REVISION_NOTE });
  expect(value(await phone.occurrences.adjustOccurrence(backpack.id)).status).toBe('in_progress');
  expect(value(await phone.occurrences.completeOccurrence(backpack.id)).status).toBe('awaiting_confirmation');
  await expect(main.getByRole('button', { name: queue.confirmItem(TASK) })).toBeVisible(LIVE);

  // 4. Bruno joins through an invite. Ana, in a tab that does not hear the change, selects the backpack.
  const bruno = await invitedGuardian(browser, await session.createInvite('Bruno Teste'), 'Bruno Teste');
  const quiet = await page.context().newPage();
  await withoutRealtime(quiet);
  await quiet.goto('/confirmations');
  const quietMain = currentPage(quiet);
  await quietMain.getByRole('checkbox', { name: TASK, exact: true }).check();
  await expect(quietMain.getByText(queue.selectedCount(1))).toBeVisible();

  // Bruno confirms both, in a batch.
  await bruno.page.goto('/confirmations');
  const brunoMain = currentPage(bruno.page);
  for (const title of [TASK, CHOSEN]) await brunoMain.getByRole('checkbox', { name: title, exact: true }).check();
  await brunoMain.getByRole('button', { name: queue.confirmSelected }).click();
  await expect(bruno.page.getByRole('status').filter({ hasText: queue.result.approved(2) })).toBeVisible();
  await bruno.context.close();

  // Ana's quiet tab confirms the same selection: nothing more happens, and it says who did it.
  await quietMain.getByRole('button', { name: queue.confirmSelected }).click();
  await expect(quiet.getByRole('status').filter({ hasText: alreadyBy('Bruno Teste') })).toBeVisible();
  await quiet.close();
  // Ana's live tab: the queue emptied by itself.
  await expect(main.getByRole('heading', { name: queue.emptyTitle })).toBeVisible(LIVE);

  // 5. The crystals: the backpack's 10 once, approved by Bruno (the phone and the web).
  const credits = (entries: { kind: string; taskTitle: string | null }[]) =>
    entries.filter((entry) => entry.kind === 'credit' && entry.taskTitle === TASK);
  const statement = value(await phone.crystals.listCrystalStatement({ childId: lia.id })).entries;
  expect(credits(statement)).toHaveLength(1);
  expect(credits(statement)[0]).toMatchObject({ amount: 10, author: { kind: 'guardian', name: 'Bruno Teste' } });
  expect(value(await phone.crystals.getCrystalSummary(lia.id))).toEqual({ balance: 15, onTheWay: 0 });

  await page.goto(`/children/${lia.id}`);
  const section = main.getByRole('region', { name: crystals.title });
  await expect(section.getByText('15 cristais', { exact: true })).toBeAttached();
  await expect(section.locator('[data-crystal-title]').filter({ hasText: new RegExp(`^${TASK}$`) })).toHaveCount(1);
  await expect(section.getByText(crystals.authors.credit.guardian('Bruno Teste')).first()).toBeVisible();

  // Lia spent 12 of the 15 (the store's redemption, from the fixture); Ana corrects the backpack.
  await addRedemption(lia.id, 12, 'Escolher o filme');
  await page.goto('/dashboard');
  await main.getByRole('button', { name: new RegExp(`^Corrigir\\s?${TASK}$`) }).click();
  const dialog = page.getByRole('dialog', { name: correction.title });
  await expect(dialog.getByText(correction.preview.partial(3, 7, 'Lia'))).toBeVisible();
  await dialog.getByRole('textbox', { name: correction.noteLabel }).fill(CORRECTION_NOTE);
  await dialog.getByRole('button', { name: correction.submit }).click();
  await expect(page.getByRole('status').filter({ hasText: correction.done.partial(TASK, 'Lia', 3, 7) })).toBeVisible();
  await expect(dialog).toBeHidden();

  // The reversal and the family's adjustment, on the web and on the phone; the credit still once.
  await page.goto(`/children/${lia.id}`);
  await expect(section.getByText('0 cristais', { exact: true })).toBeAttached();
  await expect(section.getByText(crystals.lines.reversal(TASK))).toBeVisible();
  await expect(section.getByText(crystals.lines.absorbed)).toBeVisible();
  await expect(section.getByText(crystals.absorbedExplanation('Lia', 7))).toBeVisible();
  const after = value(await phone.crystals.listCrystalStatement({ childId: lia.id })).entries;
  expect(credits(after)).toHaveLength(1);
  expect(after.filter((entry) => entry.kind === 'reversal')).toEqual([expect.objectContaining({ amount: -10, taskTitle: TASK })]);
  expect(after.filter((entry) => entry.kind === 'family_adjustment')).toEqual([expect.objectContaining({ amount: 7 })]);
  expect(value(await phone.crystals.getCrystalSummary(lia.id))).toEqual({ balance: 0, onTheWay: 0 });
  expect(value(await phone.occurrences.getOccurrence(backpack.id))).toMatchObject({ status: 'in_review', revisionNote: CORRECTION_NOTE });
});
