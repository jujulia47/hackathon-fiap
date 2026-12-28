import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES_CONFIG } from '../rules-config';
import type { ChoiceDay } from '../tasks/choice-groups';
import type { OccurrenceListItem } from '../tasks/occurrence-repository';
import type { OccurrenceStatus } from '../tasks/occurrence-status';
import {
  FOCUS_CATCH_UP_SECONDS,
  MAX_SCHEDULED_REMINDERS,
  diffReminders,
  planReminders,
  reminderSignature,
  type PlannedReminder,
} from './reminders';

const DAY = '2026-12-23';
const ZONE = 'America/Sao_Paulo';
const at = (hhmm: string, day = DAY) => new Date(`${day}T${hhmm}:00-03:00`);
const iso = (hhmm: string, day = DAY) => at(hhmm, day).toISOString();

function item(
  id: string,
  hhmm: string,
  changes: Partial<OccurrenceListItem> & { status?: OccurrenceStatus; group?: string; position?: number } = {},
): OccurrenceListItem {
  const { group = null, position = null, ...rest } = changes;
  return {
    id,
    taskId: `task-${id}`,
    childId: 'lia',
    day: DAY,
    scheduledAt: iso(hhmm),
    status: 'todo',
    crystals: 5,
    needsConfirmation: false,
    postponeCount: 0,
    childPostponeCount: 0,
    remindersSent: 0,
    revisionCount: 0,
    revisionNote: null,
    correctionCount: 0,
    mark: null,
    completedStepPositions: [],
    doneAt: null,
    approvedAt: null,
    approvedBy: null,
    awaitingConfirmationSince: null,
    pausedAt: null,
    reviewStartedOn: null,
    canceledReason: null,
    version: 1,
    task: { title: `Tarefa ${id}`, icon: 'star', category: 'home', stepCount: 0, choiceGroupId: group, choicePosition: position },
    ...rest,
  };
}

const choiceDay = (id: string, kind: ChoiceDay['group']['kind'], changes: Partial<ChoiceDay> = {}): ChoiceDay => ({
  id: `day-${id}`,
  groupId: id,
  childId: 'lia',
  day: DAY,
  chosenOccurrenceId: null,
  chosenAt: null,
  childOrder: null,
  orderedAt: null,
  closedAt: null,
  version: 1,
  group: { kind, title: `Grupo ${id}` },
  ...changes,
});

const plan = (occurrences: OccurrenceListItem[], now: string, extra: Partial<Parameters<typeof planReminders>[0]> = {}) =>
  planReminders({ occurrences, choiceDays: [], now: at(now), timeZone: ZONE, ...extra });
const ids = (reminders: PlannedReminder[]) => reminders.map((reminder) => reminder.id);

describe('planReminders', () => {
  it('one reminder at the time of each task to do still ahead, earliest first, opening the task', () => {
    const reminders = plan([item('b', '19:00'), item('a', '16:30'), item('past', '07:00')], '10:00');
    expect(reminders).toEqual([
      { id: 'reminder:occurrence:a:due', kind: 'due', at: iso('16:30'), title: 'Tarefa a', path: '/task/a' },
      { id: 'reminder:occurrence:b:due', kind: 'due', at: iso('19:00'), title: 'Tarefa b', path: '/task/b' },
    ]);
  });

  it('postponed: at the new time, with the same id (replaces the old one)', () => {
    const [reminder] = plan([item('a', '16:30', { scheduledAt: iso('17:15'), postponeCount: 1 })], '10:00');
    expect(reminder).toMatchObject({ id: 'reminder:occurrence:a:due', at: iso('17:15') });
  });

  it(`paused: "Quer retomar ou adiar?" ${DEFAULT_RULES_CONFIG.pausedReminderMinutes} minutes after the pause, no due reminder`, () => {
    const reminders = plan([item('a', '09:00', { status: 'paused', pausedAt: iso('09:50') })], '10:00');
    expect(reminders).toEqual([{ id: 'reminder:occurrence:a:paused', kind: 'paused', at: iso('10:20'), title: 'Tarefa a', path: '/task/a' }]);
    // Already past: nothing (the job returns it to todo later).
    expect(plan([item('a', '09:00', { status: 'paused', pausedAt: iso('09:00') })], '10:00')).toEqual([]);
  });

  it('started, done, awaiting, in review, not done or canceled: nothing', () => {
    const statuses: OccurrenceStatus[] = ['in_progress', 'done', 'awaiting_confirmation', 'in_review', 'not_done', 'canceled'];
    expect(plan(statuses.map((status) => item(status, '16:00', { status })), '10:00')).toEqual([]);
  });

  it('only today: another day, or a time after midnight, is left out', () => {
    expect(plan([item('tomorrow', '16:00', { day: '2026-12-24', scheduledAt: iso('16:00', '2026-12-24') })], '10:00')).toEqual([]);
    expect(plan([item('late', '23:00', { scheduledAt: iso('00:30', '2026-12-24') })], '23:30')).toEqual([]);
  });

  it('"Escolha 1 de 3" not chosen yet: one reminder for the group, at its earliest option, opening "Meu dia"', () => {
    const options = [item('o1', '16:00', { group: 'g', position: 0 }), item('o2', '15:00', { group: 'g', position: 1 })];
    expect(planReminders({ occurrences: options, choiceDays: [choiceDay('g', 'one_of_three')], now: at('10:00'), timeZone: ZONE })).toEqual([
      { id: 'reminder:choice:day-g', kind: 'choice', at: iso('15:00'), title: 'Grupo g', path: '/home' },
    ]);
  });

  it('chosen: the chosen option only (the others are canceled as not_chosen)', () => {
    const options = [
      item('o1', '16:00', { group: 'g', position: 0 }),
      item('o2', '16:00', { group: 'g', position: 1, status: 'canceled', canceledReason: 'not_chosen' }),
    ];
    const chosen = choiceDay('g', 'one_of_three', { chosenOccurrenceId: 'o1' });
    expect(ids(planReminders({ occurrences: options, choiceDays: [chosen], now: at('10:00'), timeZone: ZONE }))).toEqual(['reminder:occurrence:o1:due']);
  });

  it('"Escolha a ordem": each task, in the child\'s order at the same time', () => {
    const items = [item('x', '16:00', { group: 'o', position: 0 }), item('y', '16:00', { group: 'o', position: 1 })];
    const ordered = choiceDay('o', 'order', { childOrder: ['y', 'x'] });
    expect(ids(planReminders({ occurrences: items, choiceDays: [ordered], now: at('10:00'), timeZone: ZONE }))).toEqual([
      'reminder:occurrence:x:due',
      'reminder:occurrence:y:due',
    ]);
  });

  it('focus mode that ended: what fell inside it comes right after, if still to do; the rest as usual', () => {
    const occurrences = [item('during', '10:10'), item('done', '10:15', { status: 'done' }), item('later', '11:00'), item('before', '09:00')];
    const reminders = plan(occurrences, '10:30', { focus: { startedAt: at('10:05'), endedAt: at('10:30') } });
    const catchUp = new Date(at('10:30').getTime() + FOCUS_CATCH_UP_SECONDS * 1000).toISOString();
    expect(reminders).toEqual([
      { id: 'reminder:occurrence:during:due', kind: 'due', at: catchUp, title: 'Tarefa during', path: '/task/during' },
      { id: 'reminder:occurrence:later:due', kind: 'due', at: iso('11:00'), title: 'Tarefa later', path: '/task/later' },
    ]);
    // Planned again a second later (another change of the day): the same catch-up, so nothing changes.
    const second = new Date(at('10:30').getTime() + 1000);
    expect(planReminders({ occurrences, choiceDays: [], now: second, timeZone: ZONE, focus: { startedAt: at('10:05'), endedAt: at('10:30') } })).toEqual(reminders);
    // Once the catch-up moment passed, it is not scheduled again.
    const after = new Date(at('10:30').getTime() + (FOCUS_CATCH_UP_SECONDS + 1) * 1000);
    expect(ids(planReminders({ occurrences, choiceDays: [], now: after, timeZone: ZONE, focus: { startedAt: at('10:05'), endedAt: at('10:30') } }))).toEqual([
      'reminder:occurrence:later:due',
    ]);
  });

  it('focus mode on: planned as usual (the phone keeps them from showing)', () => {
    const occurrences = [item('during', '10:40'), item('before', '10:10')];
    expect(ids(plan(occurrences, '10:30', { focus: { startedAt: at('10:05'), endedAt: null } }))).toEqual(['reminder:occurrence:during:due']);
  });

  it('end of the day: nothing after midnight, nothing of tomorrow', () => {
    const occurrences = [item('late', '23:50'), item('tomorrow', '07:00', { day: '2026-12-24', scheduledAt: iso('07:00', '2026-12-24') })];
    expect(ids(plan(occurrences, '23:40'))).toEqual(['reminder:occurrence:late:due']);
    expect(ids(plan(occurrences, '23:55'))).toEqual([]);
  });

  it("a teen's own reminders (block 7) join the plan; today only, ahead only", () => {
    const reminders = plan([], '10:00', {
      ownReminders: [
        { id: 'own-1', title: 'Levar o livro', at: iso('18:00'), occurrenceId: null },
        { id: 'own-2', title: 'Passou', at: iso('08:00') },
      ],
    });
    expect(reminders).toEqual([{ id: 'reminder:own:own-1', kind: 'own', at: iso('18:00'), title: 'Levar o livro', path: '/home' }]);
  });

  it(`at most ${MAX_SCHEDULED_REMINDERS}, the earliest`, () => {
    const many = Array.from({ length: 60 }, (_, index) => item(`t${String(index).padStart(2, '0')}`, `${String(11 + Math.floor(index / 6)).padStart(2, '0')}:${String((index % 6) * 10).padStart(2, '0')}`));
    const reminders = plan(many, '10:00');
    expect(reminders).toHaveLength(MAX_SCHEDULED_REMINDERS);
    expect(reminders[0]!.id).toBe('reminder:occurrence:t00:due');
  });
});

describe('diffReminders', () => {
  const a: PlannedReminder = { id: 'reminder:occurrence:a:due', kind: 'due', at: iso('16:30'), title: 'A', path: '/task/a' };
  const b: PlannedReminder = { id: 'reminder:occurrence:b:due', kind: 'due', at: iso('19:00'), title: 'B', path: '/task/b' };

  it('schedules what is new, keeps what is the same, cancels what no longer applies', () => {
    const scheduled = [
      { id: a.id, signature: reminderSignature(a) },
      { id: 'reminder:occurrence:gone:due', signature: 'x' },
    ];
    expect(diffReminders([a, b], scheduled)).toEqual({ schedule: [b], cancel: ['reminder:occurrence:gone:due'] });
  });

  it('a changed one (postponed) is canceled and scheduled again with the same id', () => {
    const moved = { ...a, at: iso('17:00') };
    expect(diffReminders([moved], [{ id: a.id, signature: reminderSignature(a) }])).toEqual({ schedule: [moved], cancel: [a.id] });
  });

  it('planning twice changes nothing: no duplicates', () => {
    const scheduled = [a, b].map((reminder) => ({ id: reminder.id, signature: reminderSignature(reminder) }));
    expect(diffReminders([a, b], scheduled)).toEqual({ schedule: [], cancel: [] });
  });

  it("never touches another app's notifications (another id)", () => {
    expect(diffReminders([], [{ id: 'expo-something', signature: 'y' }])).toEqual({ schedule: [], cancel: [] });
  });
});
