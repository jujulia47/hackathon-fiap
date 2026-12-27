// B4-2, two sessions: the child's phone (an anonymous user paired with the code) asks for help and
// completes; the guardian's web sees the alert, the item in the queue and the menu's counts without
// reloading (the family's Realtime channel). "Marcar como atendido" reaches the phone. Another tab
// of the guardian confirms the item, and the first tab sees it leave, with the reason.
import { expect, test } from '@playwright/test';
import { todayIn } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';
import { guardianSession } from './guardian-session';
import { phoneSession } from './phone-session';
import { expectAccessible } from './support-axe';
import { currentPage, signUpNewGuardian } from './support';

const text = messages.alerts;
const queueText = messages.confirmations;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
// A change goes through the database, Realtime, the tag's invalidation and a new read.
const LIVE = { timeout: 15_000 };
/**
 * A menu link with its count: "Alertas, 1 alerta não lido". Chrome puts a space before the comma (the
 * screen-reader-only text is positioned apart), which reads the same.
 */
const withCount = (item: string, count: string) => new RegExp(`^${item} ?, ${count}$`);

test('the phone asks for help and completes: the web sees the alert and the queue live; another tab confirms', async ({ page }) => {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const lia = await session.addChild('Lia Teste', 9, 'gold');
  const task = await session.saveTask({
    childId: lia.id,
    title: 'Arrumar a mochila',
    icon: 'backpack',
    category: 'school',
    daysOfWeek: EVERY_DAY,
    timeOfDay: '20:00',
    needsConfirmation: true,
    crystals: 10,
  });
  const phone = await phoneSession();
  await phone.pair(await session.createPairingCode(lia.id));
  const occurrence = await session.occurrenceOf(task, todayIn('America/Sao_Paulo'));
  await session.warmUpRealtime(lia.id);

  // Ana on /alerts: nothing yet; the menu has no counts.
  await page.goto('/alerts');
  const main = currentPage(page);
  const nav = page.getByRole('navigation', { name: messages.appShell.navigation });
  await expect(main.getByRole('heading', { level: 1, name: text.title })).toBeVisible();
  await expect(main.getByRole('heading', { name: text.emptyTitle })).toBeVisible();
  await expect(nav.getByRole('link', { name: messages.appShell.items.alerts, exact: true })).toBeVisible();

  // The phone: starts, asks for help, completes.
  await phone.occurrences.startOccurrence(occurrence.id);
  await phone.occurrences.requestHelp({ occurrenceId: occurrence.id, stepPosition: null });
  const help = main.getByRole('listitem').filter({ hasText: text.help.line('Lia Teste', 'Arrumar a mochila') });
  await expect(help).toBeVisible(LIVE);
  await expect(help.locator('time')).toHaveText(/agora|há \d+ minutos?/);
  await expect(nav.getByRole('link', { name: withCount(messages.appShell.items.alerts, messages.appShell.unreadAlerts(1)) })).toBeVisible(LIVE);

  await phone.occurrences.completeOccurrence(occurrence.id);
  const confirmationsLink = nav.getByRole('link', {
    name: withCount(messages.appShell.items.confirmations, messages.appShell.awaitingConfirmation(1)),
  });
  await expect(confirmationsLink).toBeVisible(LIVE);
  await expectAccessible(page, '/alerts');

  // "Marcar como atendido": the phone sees the help arrive; the alert and its count go.
  await help.getByRole('button', { name: new RegExp(`^${text.help.attend}`) }).click();
  await expect(page.getByRole('status').filter({ hasText: text.help.attended('Lia Teste') })).toBeVisible();
  await expect(help).toHaveCount(0);
  await expect(nav.getByRole('link', { name: messages.appShell.items.alerts, exact: true })).toBeVisible();
  const detail = await phone.occurrences.getOccurrence(occurrence.id);
  expect(detail.ok && detail.value.helpRequests[0]?.attendedAt).toBeTruthy();

  // The queue, through the menu (no reload): the item is there, with the help it had.
  await confirmationsLink.click();
  await expect(page).toHaveURL(/\/confirmations$/);
  const confirm = main.getByRole('button', { name: queueText.confirmItem('Arrumar a mochila') });
  await expect(confirm).toBeVisible();
  await expect(main.getByText(queueText.marks.helped)).toBeVisible();
  await confirm.focus();

  // Another tab confirms it: here it leaves, the reason is said, and the focus goes to the title.
  const other = await page.context().newPage();
  await other.goto('/confirmations');
  await currentPage(other).getByRole('button', { name: queueText.confirmItem('Arrumar a mochila') }).click();
  await expect(other.getByRole('status').filter({ hasText: queueText.result.approvedOne('Arrumar a mochila') })).toBeVisible();

  await expect(main.getByRole('checkbox', { name: 'Arrumar a mochila' })).toHaveCount(0, LIVE);
  await expect(page.getByRole('status').filter({ hasText: queueText.left.approvedByMe('Arrumar a mochila') })).toBeVisible();
  await expect(main.getByRole('heading', { level: 1, name: queueText.title })).toBeFocused();
  await expect(main.getByRole('heading', { name: queueText.emptyTitle })).toBeVisible();
  await expect(nav.getByRole('link', { name: messages.appShell.items.confirmations, exact: true })).toBeVisible();
  await other.close();
});
