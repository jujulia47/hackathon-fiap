import { addDays, compareLocalDates, weekStartOf, type LocalDate } from '@hackathon/core';
import { expect, test, type Locator } from '@playwright/test';
import { weekRangeLabel } from '@/features/dashboard/lib/week-labels';
import { todayIn } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';
import { setOccurrenceStates } from './fixtures/occurrence-states';
import { guardianSession } from './guardian-session';
import { currentPage, signUpNewGuardian } from './support';

const text = messages.dashboard;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** The number under a label of the summary. */
const summaryValue = (main: Locator, label: string) =>
  main.locator('dl > div').filter({ has: main.page().getByText(label, { exact: true }) }).locator('dd').first();

async function expectSummary(main: Locator, expected: { done: number; awaitingConfirmation: number; pending: number; notDone: number }) {
  for (const [group, count] of Object.entries(expected) as [keyof typeof expected, number][]) {
    await expect(summaryValue(main, text.summary[group]), text.summary[group]).toHaveText(String(count));
  }
}

test('the week as the guardian reads it: summary, a child tab, next week planned and back', async ({ page }) => {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const lia = await session.addChild('Lia Teste', 9, 'gold');
  const teo = await session.addChild('Teo Teste', 15, 'dusk');
  const brush = await session.saveTask({ childId: lia.id, title: 'Escovar os dentes', icon: 'tooth', category: 'self_care', daysOfWeek: EVERY_DAY, timeOfDay: '08:00' });
  const read = await session.saveTask({ childId: lia.id, title: 'Ler 10 minutos', icon: 'book', category: 'school', daysOfWeek: EVERY_DAY, timeOfDay: '19:00' });
  const room = await session.saveTask({ childId: teo.id, title: 'Arrumar o quarto', icon: 'broom', category: 'home', daysOfWeek: EVERY_DAY, timeOfDay: '18:00' });

  // Today and the days of this week before it (none on a Monday): the counts follow.
  // The family's timezone, as createFamily sets it.
  const today = todayIn('America/Sao_Paulo');
  const start = weekStartOf(today);
  const pastDays: LocalDate[] = [];
  for (let day = start; compareLocalDates(day, today) < 0; day = addDays(day, 1)) pastDays.push(day);
  const past = pastDays.length;
  await setOccurrenceStates(brush.id, [{ day: today, status: 'done' }, ...pastDays.map((day) => ({ day, status: 'not_done' as const }))]);
  await setOccurrenceStates(read.id, [{ day: today, status: 'awaiting_confirmation' }, ...pastDays.map((day) => ({ day, status: 'done' as const }))]);
  await setOccurrenceStates(room.id, [{ day: today, status: 'todo' }, ...pastDays.map((day) => ({ day, status: 'done' as const }))]);

  await page.goto('/dashboard');
  const main = currentPage(page);
  await expect(main.getByRole('heading', { level: 1, name: text.greeting('Ana Teste') })).toBeVisible();
  const thisWeek = weekRangeLabel(start, Number(today.slice(0, 4)));
  await expect(main.getByRole('heading', { level: 2, name: thisWeek })).toBeVisible();
  await expect(main.getByText(text.today, { exact: true })).toBeVisible();
  await expectSummary(main, { done: 1 + 2 * past, awaitingConfirmation: 1, pending: 1, notDone: past });
  await expect(main.getByRole('link', { name: text.seeConfirmations })).toHaveAttribute('href', '/confirmations');

  // Lia's tab: only her tasks, and the child in the URL.
  await main.getByRole('tab', { name: 'Lia Teste' }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard\\?child=${lia.id}$`));
  await expectSummary(main, { done: 1 + past, awaitingConfirmation: 1, pending: 0, notDone: past });
  await expect(main.getByText('Escovar os dentes').first()).toBeVisible();
  await expect(main.getByText('Arrumar o quarto')).toHaveCount(0);

  // Next week: calculated from the routine, every day planned, nothing written.
  await main.getByRole('button', { name: text.nextWeek }).click();
  const next = addDays(start, 7);
  await expect(page).toHaveURL(new RegExp(`child=${lia.id}&week=${next}$`));
  await expect(main.getByRole('heading', { level: 2, name: weekRangeLabel(next, Number(today.slice(0, 4))) })).toBeVisible();
  await expect(main.getByText(text.planned, { exact: true })).toHaveCount(14);
  await expect(main.getByText('Arrumar o quarto')).toHaveCount(0);
  await expectSummary(main, { done: 0, awaitingConfirmation: 0, pending: 0, notDone: 0 });

  // Back to this week.
  await main.getByRole('button', { name: text.thisWeek }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard\\?child=${lia.id}$`));
  await expect(main.getByRole('heading', { level: 2, name: thisWeek })).toBeVisible();
  await expectSummary(main, { done: 1 + past, awaitingConfirmation: 1, pending: 0, notDone: past });

  // Teo's tab: his task only.
  await main.getByRole('tab', { name: 'Teo Teste' }).click();
  await expectSummary(main, { done: past, awaitingConfirmation: 0, pending: 1, notDone: 0 });
  await expect(main.getByText('Escovar os dentes')).toHaveCount(0);
});

test('the days stack on a 360px phone and sit side by side on a desktop, without sideways scrolling', async ({ page }) => {
  await signUpNewGuardian(page, 'Ana Teste');
  const session = await guardianSession(page);
  await session.createFamily('Família Teste', 'Ana Teste');
  const lia = await session.addChild('Lia Teste', 9, 'gold');
  await session.saveTask({ childId: lia.id, title: 'Separar e lavar a própria roupa no fim de semana', icon: 'shirt', category: 'home', daysOfWeek: EVERY_DAY, timeOfDay: '10:00' });

  for (const { width, stacked } of [
    { width: 360, stacked: true },
    { width: 1280, stacked: false },
  ]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/dashboard');
    const days = currentPage(page).getByRole('list', { name: text.daysTitle }).locator(':scope > li');
    await expect(days).toHaveCount(7);
    const [first, second] = [await days.nth(0).boundingBox(), await days.nth(1).boundingBox()];
    // Stacked: the second day is below the first. Side by side: on the same row.
    expect(second!.y > first!.y + first!.height - 1, `${width}px`).toBe(stacked);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${width}px`).toBeLessThanOrEqual(0);
  }
});
