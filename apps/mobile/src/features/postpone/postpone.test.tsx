import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ruleError, type MyContext } from '@hackathon/core';
import { fireEvent, screen, within } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import ChildLayout from '@/app/(child)/_layout';
import ChildHomeRoute from '@/app/(child)/home';
import TaskRoute from '@/app/(child)/task/[id]';
import { messages } from '@/messages/pt-BR';
import {
  FAKE_CHILD_CONTEXT,
  fakeOccurrence,
  fakeOccurrenceDetail,
  fakeRepositories,
  type FakeOptions,
} from '@/testing/fake-repositories';
import { freezeClock } from '@/testing/freeze-clock';
import { renderApp } from '@/testing/render-app';

const text = messages.postpone;
const ROUTES = {
  '(child)/_layout': ChildLayout,
  '(child)/home': ChildHomeRoute,
  '(child)/task/[id]': TaskRoute,
};
const TEEN: MyContext = { ...FAKE_CHILD_CONTEXT, mode: 'teen' };

// Luísa's day, 22/12 in São Paulo. The clock of the tests is 10h there; the bed was at 7h.
const BED = fakeOccurrence({ id: 'bed', scheduledAt: '2026-12-22T10:00:00Z' });
const BACKPACK = fakeOccurrence({
  id: 'backpack',
  scheduledAt: '2026-12-22T22:00:00Z', // 19h
  task: { title: 'Preparar a mochila', icon: 'backpack', category: 'school', stepCount: 3 },
});

async function open(path: string, options: FakeOptions = {}) {
  const fakes = fakeRepositories({ userId: 'anonymous-1', ...options });
  await renderApp(ROUTES, fakes.all, path);
  return fakes;
}

const suggestion = (kind: keyof typeof text.suggestions, time: string) => ({ name: text.option(text.suggestions[kind], time) });

beforeEach(() => freezeClock());

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('Adiar, from the "Agora" card', () => {
  it('the sheet: the DS sentence, the suggestions of the morning (15 min, 30 min, 1 h, after lunch) and "Outro horário"', async () => {
    await open('/home', { day: [BED] });
    await fireEvent.press(await screen.findByRole('button', { name: text.action }));
    const sheet = await screen.findByTestId('postpone-sheet');
    expect(within(sheet).getByRole('header', { name: text.title })).toBeOnTheScreen();
    for (const [kind, time] of [
      ['in_15', '10h15'],
      ['in_30', '10h30'],
      ['in_60', '11h'],
      ['after_lunch', '13h30'],
    ] as const) {
      expect(within(sheet).getByRole('button', suggestion(kind, time))).toBeOnTheScreen();
    }
    expect(within(sheet).getByRole('button', { name: text.other })).toBeOnTheScreen();
    await fireEvent.press(within(sheet).getByRole('button', { name: messages.ui.cancel }));
    expect(screen.queryByTestId('postpone-sheet')).toBeNull();
  });

  it('postponing: the tag "Adiada para 10h15", announced; then the limit of the day (child: once) takes the button\'s place', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    const fakes = await open('/home', { day: [BED] });
    await fireEvent.press(await screen.findByRole('button', { name: text.action }));
    await fireEvent.press(screen.getByRole('button', suggestion('in_15', '10h15')));
    expect(fakes.occurrences.postponeOccurrence).toHaveBeenCalledWith({ occurrenceId: 'bed', newTime: '2026-12-22T13:15:00.000Z' });
    expect(announce).toHaveBeenCalledWith(text.done('10h15'));

    const card = await screen.findByTestId('now-card');
    expect(await within(card).findByText(messages.myDay.postponedTag('10h15'))).toBeOnTheScreen();
    expect(screen.queryByTestId('postpone-sheet')).toBeNull();
    expect(within(card).queryByRole('button', { name: text.action })).toBeNull();
    expect(within(card).getByTestId('postpone-limit')).toHaveTextContent(text.limitReached.child);
  });

  it('the list and the "Agora" follow the new time', async () => {
    await open('/home', { day: [BED, BACKPACK] });
    await fireEvent.press(await screen.findByRole('button', { name: text.action }));
    // After dinner is not offered in the morning: 13h30, after lunch, goes after the bed's 7h but
    // before the backpack's 19h.
    await fireEvent.press(screen.getByRole('button', suggestion('after_lunch', '13h30')));
    const card = await screen.findByTestId('now-card');
    expect(await within(card).findByText(messages.myDay.postponedTag('13h30'))).toBeOnTheScreen();
    expect(within(card).getByText('Arrumar a cama')).toBeOnTheScreen();
    expect(screen.getByTestId('occurrence-backpack')).toBeOnTheScreen();
  });

  it('limit reached: no "Adiar", a gentle sentence instead; a teen still has a second one', async () => {
    await open('/home', { day: [{ ...BED, postponeCount: 1, childPostponeCount: 1 }] });
    const card = await screen.findByTestId('now-card');
    expect(within(card).queryByRole('button', { name: text.action })).toBeNull();
    expect(within(card).getByText(text.limitReached.child)).toBeOnTheScreen();
  });

  it('teen: one postpone used, the second is still there', async () => {
    await open('/home', { context: TEEN, day: [{ ...BED, postponeCount: 1, childPostponeCount: 1 }] });
    expect(await screen.findByRole('button', { name: text.action })).toBeOnTheScreen();
  });

  it("a guardian's postpone does not use the child's limit: the tag shows and \"Adiar\" stays", async () => {
    await open('/home', { day: [{ ...BED, scheduledAt: '2026-12-22T14:00:00Z', postponeCount: 1, childPostponeCount: 0 }] });
    const card = await screen.findByTestId('now-card');
    expect(within(card).getByText(messages.myDay.postponedTag('11h'))).toBeOnTheScreen();
    expect(within(card).getByRole('button', { name: text.action })).toBeOnTheScreen();
  });

  it('refused by the database (the limit was used on another screen): the sheet says why', async () => {
    const fakes = await open('/home', { day: [BED] });
    fakes.occurrences.postponeOccurrence.mockImplementationOnce(() => Promise.resolve({ ok: false, error: ruleError('postpone_limit_reached') }) as never);
    await fireEvent.press(await screen.findByRole('button', { name: text.action }));
    await fireEvent.press(screen.getByRole('button', suggestion('in_30', '10h30')));
    expect(await within(screen.getByTestId('postpone-sheet')).findByText(messages.errors.rule.postpone_limit_reached)).toBeOnTheScreen();
  });
});

describe('Outro horário', () => {
  it('hour and minutes with "mais cedo" and "mais tarde", inside today; the time is adjustable for TalkBack', async () => {
    const fakes = await open('/home', { day: [BED] });
    await fireEvent.press(await screen.findByRole('button', { name: text.action }));
    await fireEvent.press(screen.getByRole('button', { name: text.other }));
    const picker = screen.getByTestId('postpone-picker');
    const time = within(picker).getByRole('adjustable', { name: text.picker });
    expect(time).toHaveAccessibilityValue({ text: '10h15' });

    await fireEvent.press(within(picker).getByRole('button', { name: text.later.hour }));
    expect(time).toHaveAccessibilityValue({ text: '11h15' });
    await fireEvent(time, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(time).toHaveAccessibilityValue({ text: '11h10' });

    // Never before the next 5 minutes (10h05).
    await fireEvent.press(within(picker).getByRole('button', { name: text.earlier.hour }));
    await fireEvent.press(within(picker).getByRole('button', { name: text.earlier.minutes }));
    expect(time).toHaveAccessibilityValue({ text: '10h05' });
    expect(within(picker).getByRole('button', { name: text.earlier.minutes })).toBeDisabled();
    expect(within(picker).getByRole('button', { name: text.earlier.hour })).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: text.confirm('10h05') }));
    expect(fakes.occurrences.postponeOccurrence).toHaveBeenCalledWith({ occurrenceId: 'bed', newTime: '2026-12-22T13:05:00.000Z' });
  });

  it('late at night: never after 23h55; with no time left, the sheet says so', async () => {
    freezeClock(new Date('2026-12-23T02:40:00Z')); // 23h40
    await open('/home', { day: [{ ...BED, scheduledAt: '2026-12-23T02:00:00Z' }] });
    await fireEvent.press(await screen.findByRole('button', { name: text.action }));
    expect(screen.getByRole('button', suggestion('in_15', '23h55'))).toBeOnTheScreen();
    expect(screen.queryByRole('button', suggestion('in_30', '0h10'))).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: text.other }));
    expect(screen.getByRole('button', { name: text.later.minutes })).toBeDisabled();
  });

  it('at 23h55 there is no time left today', async () => {
    freezeClock(new Date('2026-12-23T02:55:00Z')); // 23h55
    await open('/home', { day: [{ ...BED, scheduledAt: '2026-12-23T02:00:00Z' }] });
    await fireEvent.press(await screen.findByRole('button', { name: text.action }));
    expect(screen.getByText(text.noTimeLeft)).toBeOnTheScreen();
  });
});

describe('Adiar, in the task', () => {
  it('to do and paused: "Adiar" (paused counts too); in progress: not offered', async () => {
    await open('/task/occ-1', { details: [fakeOccurrenceDetail({ status: 'paused' })] });
    expect(await screen.findByRole('button', { name: text.action })).toBeOnTheScreen();
  });

  it('in progress: no "Adiar"', async () => {
    await open('/task/occ-1', { details: [fakeOccurrenceDetail({ status: 'in_progress' })] });
    await screen.findByRole('button', { name: messages.task.pause });
    expect(screen.queryByRole('button', { name: text.action })).toBeNull();
  });

  it('postponed in the task: the header shows the tag and the limit sentence', async () => {
    const fakes = await open('/task/occ-1', { details: [fakeOccurrenceDetail()] });
    await fireEvent.press(await screen.findByRole('button', { name: text.action }));
    await fireEvent.press(screen.getByRole('button', suggestion('in_60', '11h')));
    expect(fakes.occurrences.postponeOccurrence).toHaveBeenCalledWith({ occurrenceId: 'occ-1', newTime: '2026-12-22T14:00:00.000Z' });
    expect(await screen.findByText(messages.myDay.postponedTag('11h'))).toBeOnTheScreen();
    expect(screen.getByText(text.limitReached.child)).toBeOnTheScreen();
  });
});
