// Choice groups (B4-4): the guardian creates "Escolha 1 de 3" in Nova tarefa → Grupo de escolha with
// two tasks Lia already has, for every day. The group reaches Lia's phone through the database (a
// paired anonymous session with the app's RLS, as the phone does): today's group day, nothing
// chosen, starting an option before choosing is refused. Lia chooses on the phone, and the board,
// already open, shows "Escolheu …" by itself (Realtime); once started, the choice is locked.
import { expect, test } from '@playwright/test';
import { todayIn } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';
import { guardianSession, value } from './guardian-session';
import { phoneSession } from './phone-session';
import { expectAccessible } from './support-axe';
import { currentPage, signUpNewGuardian } from './support';

const text = messages.choiceGroups;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

test('creates "Escolha 1 de 3" on the web; the phone chooses and the board shows it', async ({ page }) => {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const lia = await session.addChild('Lia Teste', 9, 'gold');
  for (const [title, icon] of [
    ['Regar as plantas', 'plant'],
    ['Pôr a mesa', 'star'],
  ] as const) {
    await session.saveTask({ childId: lia.id, title, icon, category: 'home', daysOfWeek: EVERY_DAY, timeOfDay: '08:00', crystals: 5 });
  }
  const phone = await phoneSession();
  await phone.pair(await session.createPairingCode(lia.id));
  await session.warmUpRealtime(lia.id);

  // Nova tarefa → Grupo de escolha.
  await page.goto(`/tasks/new?child=${lia.id}`);
  const main = currentPage(page);
  await main.getByRole('button', { name: new RegExp(`^${text.startTitle}\\s`) }).click();
  // The kind's radio is visually hidden: a person clicks its tile.
  const kinds = main.getByRole('radiogroup', { name: text.kindLegend });
  await kinds.locator('label').filter({ hasText: text.kinds.one_of_three.label }).click();
  await expect(kinds.getByRole('radio', { name: new RegExp(text.kinds.one_of_three.label) })).toBeChecked();
  await expect(main.getByText(text.kinds.one_of_three.description)).toBeVisible();
  await main.getByRole('textbox', { name: new RegExp(text.title) }).fill('Ajudar em casa');
  for (const day of EVERY_DAY) await main.getByRole('checkbox', { name: messages.taskForm.dayNames[day] }).check();
  await main.getByLabel(messages.taskForm.timeOfDay).fill('23:00');
  for (const title of ['Regar as plantas', 'Pôr a mesa']) {
    await main.getByRole('combobox', { name: text.options.existingLabel }).selectOption({ label: title });
    await main.getByRole('button', { name: text.options.addExisting }).click();
  }
  await expectAccessible(page, '/tasks/new (Grupo de escolha)');
  await main.getByRole('button', { name: text.create }).click();

  // Tarefas: the group is one item with its two tasks.
  await expect(page.getByRole('status').filter({ hasText: text.created })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/tasks\\?child=${lia.id}$`));
  await expect(main.getByRole('heading', { name: 'Ajudar em casa' })).toBeVisible();
  const options = main.getByRole('list', { name: text.card.optionsLabel });
  await expect(options.getByRole('listitem')).toHaveText([/Regar as plantas/, /Pôr a mesa/]);

  // The phone, through the database: today's group day, nothing chosen yet.
  const today = todayIn('America/Sao_Paulo');
  const [choiceDay] = value(await phone.occurrences.listChoiceDays({ childIds: [lia.id], from: today, to: today }));
  expect(choiceDay).toMatchObject({ day: today, chosenOccurrenceId: null, group: { kind: 'one_of_three', title: 'Ajudar em casa' } });
  const day = value(await phone.occurrences.listOccurrences({ childIds: [lia.id], from: today, to: today }));
  const table = day.find((item) => item.task.title === 'Pôr a mesa')!;
  const plants = day.find((item) => item.task.title === 'Regar as plantas')!;
  expect([table.task.choiceGroupId, plants.task.choiceGroupId]).toEqual([choiceDay!.groupId, choiceDay!.groupId]);
  const early = await phone.occurrences.startOccurrence(table.id);
  expect(early.ok ? null : early.error).toMatchObject({ kind: 'rule', code: 'choice_required' });

  // The board, open before the choice, shows it by itself.
  await page.goto('/dashboard');
  await expect(main.getByText(text.board.waiting).first()).toBeVisible();
  value(await phone.occurrences.chooseOption({ choiceDayId: choiceDay!.id, occurrenceId: table.id }));
  await expect(main.getByText(text.board.chose('Pôr a mesa')).first()).toBeVisible({ timeout: 15_000 });

  // The other option left Lia's day; once started, the choice cannot change.
  const after = value(await phone.occurrences.listOccurrences({ childIds: [lia.id], from: today, to: today }));
  expect(after.find((item) => item.id === plants.id)).toMatchObject({ status: 'canceled', canceledReason: 'not_chosen' });
  value(await phone.occurrences.startOccurrence(table.id));
  const swap = await phone.occurrences.chooseOption({ choiceDayId: choiceDay!.id, occurrenceId: plants.id });
  expect(swap.ok ? null : swap.error).toMatchObject({ kind: 'rule', code: 'choice_locked' });
});
