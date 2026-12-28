// Postponing (B4-5). Ana changes today's time of Lia's task on the board ("Mudar horário de hoje",
// no limit), and Lia's phone (a paired anonymous session with the app's RLS, as the phone does)
// hears it on its day's channel and reads the new time. Then Lia postpones from the phone: the first
// passes, the second is refused (child mode: once a day; Ana's change did not count), and the board
// shows the tag by itself. The times are the core's suggestions for now, so the test needs a little
// of the day left in São Paulo.
import { expect, test } from '@playwright/test';
import { postponeSuggestions, type ChildDaySubscription } from '@hackathon/core';
import { timeIn, todayIn } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';
import { guardianSession, value } from './guardian-session';
import { phoneSession } from './phone-session';
import { expectAccessible } from './support-axe';
import { currentPage, signUpNewGuardian } from './support';

const text = messages.reschedule;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const ZONE = 'America/Sao_Paulo';
const LIVE = { timeout: 15_000 };

test("the guardian changes today's time and the phone sees it; the child's second postpone is refused", async ({ page }) => {
  test.skip(postponeSuggestions(new Date(), ZONE).length < 3, 'too close to the end of the day in São Paulo');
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
    timeOfDay: '23:50',
    crystals: 10,
  });
  const phone = await phoneSession();
  await phone.pair(await session.createPairingCode(lia.id));
  await session.warmUpRealtime(lia.id);
  const today = todayIn(ZONE);
  const occurrence = await session.occurrenceOf(task, today);

  // The phone listens to its day, as "Meu dia" does.
  let heard = () => {};
  const changed = new Promise<void>((resolve) => (heard = resolve));
  const subscription = await new Promise<ChildDaySubscription>((resolve, reject) => {
    const opened: ChildDaySubscription = phone.occurrences.subscribeToChildDay(
      lia.id,
      () => heard(),
      (status) => (status === 'subscribed' ? resolve(opened) : reject(new Error(`channel ${status}`))),
    );
  });

  try {
    // Ana, on the board: "Mudar horário de hoje", the second suggestion.
    await page.goto('/dashboard');
    const main = currentPage(page);
    await main.getByRole('button', { name: new RegExp(`^${text.action}\\s?Arrumar a mochila$`) }).click();
    const dialog = page.getByRole('dialog', { name: text.title });
    await expect(dialog.getByText(text.description('Arrumar a mochila', 'Lia', '23:50'))).toBeVisible();
    await expectAccessible(page, '/dashboard (Mudar horário de hoje)');
    const radios = dialog.getByRole('radio');
    await expect(radios.first()).toBeAttached();
    const label = (await dialog.locator('label').filter({ has: page.getByRole('radio') }).nth(1).textContent()) ?? '';
    await dialog.locator('label').filter({ has: page.getByRole('radio') }).nth(1).click();
    await dialog.getByRole('button', { name: text.submit }).click();
    await expect(dialog).toBeHidden();
    const chosen = /(\d{2}:\d{2})/.exec(label)?.[1] ?? '';
    await expect(page.getByRole('status').filter({ hasText: text.done('Arrumar a mochila', 'Lia', chosen) })).toBeVisible();

    // The phone hears it and reads the new time; Ana's change does not count toward Lia's limit.
    await expect(changed).resolves.toBeUndefined();
    const seen = value(await phone.occurrences.listOccurrences({ childIds: [lia.id], from: today, to: today })).find(
      (item) => item.id === occurrence.id,
    );
    expect(seen).toMatchObject({ postponeCount: 1, childPostponeCount: 0 });
    expect(timeIn(seen!.scheduledAt, ZONE)).toBe(chosen);

    // Lia postpones once; the second is refused (child mode).
    const [first, second] = postponeSuggestions(new Date(), ZONE);
    const byLia = value(await phone.occurrences.postponeOccurrence({ occurrenceId: occurrence.id, newTime: first!.at }));
    expect([byLia.postponeCount, byLia.childPostponeCount]).toEqual([2, 1]);
    const again = await phone.occurrences.postponeOccurrence({ occurrenceId: occurrence.id, newTime: second!.at });
    expect(again.ok ? null : again.error).toMatchObject({ kind: 'rule', code: 'postpone_limit_reached' });

    // The board follows by itself: the tag with Lia's time.
    await expect(main.getByText(text.postponedTo(timeIn(first!.at, ZONE)))).toBeVisible(LIVE);
  } finally {
    await subscription.unsubscribe();
  }
});
