// Acceptance of block 3 ("a task created on the web shows up and is started on the phone"), in one
// test, for the video and the evaluator's guide. The web goes through the screens, as Ana does; the
// phone is an anonymous user of @hackathon/infrastructure with the publishable key (ADR-018), on
// the same repositories as the phone's "Meu dia" and guided task. No secret key anywhere.
//
//  1. Ana creates her family and Luísa through the web, opens "Conectar celular" and reads the code.
//  2. The phone signs in anonymously and pairs with that code: it becomes Luísa.
//  3. Ana creates, through the web, a task for today with 2 steps and a guardian's check.
//  4. The phone reads its day, finds the task, starts it, marks both steps, asks for help and completes it.
//  5. The week's dashboard shows Luísa's task as "Aguardando confirmação".
import { nextStepIndex } from '@hackathon/core';
import { expect, test, type Locator } from '@playwright/test';
import { dayTitle } from '@/features/dashboard/lib/week-labels';
import { todayIn } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';
import { value } from './guardian-session';
import { phoneSession } from './phone-session';
import { addChild, createFamily, currentPage, goTo, signUpNewGuardian } from './support';

const form = messages.taskForm;
const catalog = messages.taskCatalog;
const CODE_PATTERN = /^\d{3} \d{3}$/;
const TITLE = 'Arrumar a mochila';
const STEPS = ['Separar os cadernos', 'Fechar o zíper'];

/** Picks a tile or chip by clicking its label: the radio is visually hidden. */
async function pickTile(main: Locator, group: string, option: string) {
  const radios = main.getByRole('radiogroup', { name: group });
  await radios.locator('label').filter({ hasText: option }).click();
  await expect(radios.getByRole('radio', { name: option })).toBeChecked();
}

test('block 3 acceptance: a task created on the web shows up and is started on the phone', async ({ page }) => {
  const main = currentPage(page);
  // The family's timezone, as the onboarding sets it in these tests.
  const today = todayIn('America/Sao_Paulo');

  // 1. Ana, her family and Luísa, through the screens.
  await signUpNewGuardian(page, 'Ana Teste');
  await createFamily(page, 'Família Teste', 'Ana Teste');
  await addChild(page, 'Luísa Teste', 9, messages.ui.avatarColors.gold, 'child');
  await main.getByRole('link', { name: messages.onboarding.children.finish }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  // Ana opens "Conectar celular" on Luísa's profile and reads the code on the screen.
  await goTo(page, 'children');
  await main.getByRole('link', { name: 'Luísa Teste' }).click();
  const phoneSection = main.getByRole('region', { name: messages.children.phone.title });
  await phoneSection.getByRole('button', { name: messages.children.phone.connect }).click();
  const dialog = page.getByRole('dialog', { name: messages.pairingDialog.title });
  const codeText = dialog.getByText(CODE_PATTERN);
  await expect(codeText).toBeVisible();
  const code = (await codeText.textContent()) ?? '';

  // 2. The phone: an anonymous user that pairs with the code typed as read.
  const phone = await phoneSession();
  const context = await phone.pair(code);
  expect(context.profile.displayName).toBe('Luísa Teste');
  await expect(dialog.getByRole('heading', { name: messages.pairingDialog.connectedTitle })).toBeVisible({ timeout: 10_000 });
  await dialog.getByRole('button', { name: messages.pairingDialog.done }).click();

  // 3. Ana creates today's task for Luísa: from scratch, 2 steps, with a guardian's check.
  await goTo(page, 'tasks');
  await main.getByRole('link', { name: messages.tasks.newTask }).click();
  await main.getByRole('button', { name: new RegExp(`^${catalog.fromScratch} `) }).click();
  // Luísa is the only child: already chosen.
  await expect(main.getByRole('combobox', { name: form.child })).toHaveValue(context.profile.id);
  await main.getByRole('textbox', { name: form.title, exact: true }).fill(TITLE);
  await pickTile(main, form.icon, form.iconNames.backpack);
  await pickTile(main, form.category, messages.tasks.categories.school);
  for (const step of STEPS) {
    await main.getByRole('button', { name: form.addStep }).click();
    await page.keyboard.type(step);
  }
  await pickTile(main, form.repeat, form.repeatOptions.once);
  await main.getByLabel(form.dueDate, { exact: true }).fill(today);
  await main.getByLabel(form.timeOfDay, { exact: true }).fill('23:30');
  const check = main.getByRole('switch', { name: form.needsConfirmation });
  await check.click();
  await expect(check).toBeChecked();
  await main.getByRole('button', { name: form.submitCreate }).click();
  await expect(page.getByText(form.created).first()).toBeVisible();

  // 4. The phone reads its day (the query of "Meu dia") and finds the task.
  const day = value(await phone.occurrences.listOccurrences({ childIds: [context.profile.id], from: today, to: today }));
  const item = day.find((occurrence) => occurrence.task.title === TITLE);
  expect(item, 'the task shows up on the phone').toBeDefined();
  expect(item!.status).toBe('todo');
  expect(item!.task.stepCount).toBe(2);
  const id = item!.id;

  // The guided task: start, the 2 steps, ask for help (still in progress) and complete.
  const detail = value(await phone.occurrences.getOccurrence(id));
  expect(detail.task.steps.map((step) => step.text)).toEqual(STEPS);
  expect(value(await phone.occurrences.startOccurrence(id)).status).toBe('in_progress');
  for (const step of detail.task.steps) {
    await phone.occurrences.markStep({ occurrenceId: id, position: step.position, done: true }).then(value);
  }
  const marked = value(await phone.occurrences.getOccurrence(id));
  expect(marked.completedStepPositions).toEqual([0, 1]);
  // Help goes with the step the child is on, as the phone sends it: none left here, so null.
  const next = nextStepIndex(marked.task.steps, marked.completedStepPositions);
  const stepPosition = next === null ? null : marked.task.steps[next]!.position;
  expect(stepPosition).toBeNull();
  const help = value(await phone.occurrences.requestHelp({ occurrenceId: id, stepPosition }));
  expect(help.attendedAt).toBeNull();
  expect(value(await phone.occurrences.getOccurrence(id)).status).toBe('in_progress');
  expect(value(await phone.occurrences.completeOccurrence(id)).status).toBe('awaiting_confirmation');

  // 5. The week's dashboard: Luísa's task waits for the check.
  await goTo(page, 'dashboard');
  const todayCard = main.getByRole('region', { name: new RegExp(`^${dayTitle(today)}`) });
  await expect(todayCard.getByRole('listitem').filter({ hasText: TITLE })).toContainText(
    messages.occurrenceStatus.awaiting_confirmation,
  );
});
