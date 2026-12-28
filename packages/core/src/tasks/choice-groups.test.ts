import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES_CONFIG } from '../rules-config';
import {
  arrangeChildDay,
  checkChoiceGroupDraft,
  countableOccurrences,
  moveInOrder,
  orderedOptions,
  type ChoiceDay,
  type ChoiceGroupDraft,
} from './choice-groups';
import { dayProgress, groupByPeriod, pickNowOccurrence } from './my-day';
import type { OccurrenceListItem } from './occurrence-repository';
import type { OccurrenceStatus } from './occurrence-status';

const DAY = '2026-12-23';

/** An occurrence of DAY at hh:mm in São Paulo (UTC-3), optionally an option of a group. */
function item(
  id: string,
  hhmm: string,
  { status = 'todo', group = null, position = null, reason = null }: { status?: OccurrenceStatus; group?: string | null; position?: number | null; reason?: 'not_chosen' | 'task_changed' | null } = {},
): OccurrenceListItem {
  return {
    id,
    taskId: `task-${id}`,
    childId: 'lia',
    day: DAY,
    scheduledAt: `${DAY}T${hhmm}:00-03:00`,
    status,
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
    canceledReason: reason,
    version: 1,
    task: { title: id, icon: 'star', category: 'home', stepCount: 0, choiceGroupId: group, choicePosition: position },
  };
}

function choiceDay(id: string, kind: ChoiceDay['group']['kind'], changes: Partial<ChoiceDay> = {}): ChoiceDay {
  return {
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
  };
}

const now = (hhmm: string) => new Date(`${DAY}T${hhmm}:00-03:00`);

describe('checkChoiceGroupDraft', () => {
  const draft: ChoiceGroupDraft = {
    kind: 'one_of_three',
    title: 'Ajudar em casa',
    daysOfWeek: [6],
    timeOfDay: '10:00',
    optionCount: 3,
    existingTaskIds: ['a'],
  };

  it('a full draft has no problem', () => {
    expect(checkChoiceGroupDraft(draft)).toEqual({});
  });

  it('says what each field is missing', () => {
    expect(checkChoiceGroupDraft({ ...draft, kind: null, title: '  ', daysOfWeek: [], timeOfDay: '', optionCount: 1 })).toEqual({
      kind: 'kind_required',
      title: 'title_required',
      days: 'days_required',
      time: 'time_required',
      options: 'too_few_options',
    });
  });

  it('2 or 3 options (rules_config), no task twice, and the title length of a task', () => {
    expect(DEFAULT_RULES_CONFIG.choiceGroupMinOptions).toBe(2);
    expect(DEFAULT_RULES_CONFIG.choiceGroupMaxOptions).toBe(3);
    expect(checkChoiceGroupDraft({ ...draft, optionCount: 2 })).toEqual({});
    expect(checkChoiceGroupDraft({ ...draft, optionCount: 4 }).options).toBe('too_many_options');
    expect(checkChoiceGroupDraft({ ...draft, existingTaskIds: ['a', 'a'] }).options).toBe('repeated_option');
    expect(checkChoiceGroupDraft({ ...draft, title: 'x'.repeat(DEFAULT_RULES_CONFIG.taskTitleMaxLength + 1) }).title).toBe('title_too_long');
  });
});

describe('order helpers', () => {
  const options = [item('bath', '18:00', { group: 'g', position: 2 }), item('homework', '18:00', { group: 'g', position: 0 }), item('bag', '18:00', { group: 'g', position: 1 })];

  it("the guardians' order until the child orders; then the child's, with an unknown one at the end", () => {
    expect(orderedOptions(null, options).map((o) => o.id)).toEqual(['homework', 'bag', 'bath']);
    expect(orderedOptions({ childOrder: ['bath', 'homework', 'bag'] }, options).map((o) => o.id)).toEqual(['bath', 'homework', 'bag']);
    expect(orderedOptions({ childOrder: ['bath', 'homework'] }, options).map((o) => o.id)).toEqual(['bath', 'homework', 'bag']);
  });

  it('"Subir" and "Descer" move one place; at an end nothing moves', () => {
    expect(moveInOrder(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moveInOrder(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
    expect(moveInOrder(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
    expect(moveInOrder(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c']);
  });
});

describe('arrangeChildDay: one of three', () => {
  const options = [
    item('plants', '10:00', { group: 'g', position: 0 }),
    item('table', '10:00', { group: 'g', position: 1 }),
    item('towels', '10:00', { group: 'g', position: 2 }),
  ];
  const brush = item('brush', '08:00');

  it('without a choice, the options are one "Você escolhe" entry, a todo for the "Agora" and the progress', () => {
    const entries = arrangeChildDay([brush, ...options], [choiceDay('g', 'one_of_three')]);
    expect(entries.map((entry) => entry.kind)).toEqual(['occurrence', 'choice']);
    const choice = entries[1]!;
    expect(choice.kind === 'choice' && choice.options.map((o) => o.id)).toEqual(['plants', 'table', 'towels']);
    expect(dayProgress(entries)).toEqual({ done: 0, total: 2 });
    // At 10:30 the choice is the "Agora" (brush, at 8:00, is older).
    expect(pickNowOccurrence(entries, now('10:30'))?.id).toBe('day-g');
    expect(groupByPeriod(entries, 'America/Sao_Paulo')[0]!.occurrences).toHaveLength(2);
  });

  it('chosen: only the chosen one shows, with "Trocar" until it starts; the others leave the day', () => {
    const chosen = choiceDay('g', 'one_of_three', { chosenOccurrenceId: 'table', chosenAt: `${DAY}T12:00:00Z` });
    const day = [options[0]!, options[1]!, options[2]!].map((option) =>
      option.id === 'table' ? option : { ...option, status: 'canceled' as const, canceledReason: 'not_chosen' as const },
    );
    const [entry] = arrangeChildDay(day, [chosen]);
    expect(entry).toMatchObject({ kind: 'occurrence', id: 'table', group: { kind: 'one_of_three', canChange: true } });
    expect(dayProgress(arrangeChildDay(day, [chosen]))).toEqual({ done: 0, total: 1 });

    const started = arrangeChildDay(
      day.map((option) => (option.id === 'table' ? { ...option, status: 'in_progress' as const } : option)),
      [chosen],
    );
    expect(started).toHaveLength(1);
    expect(started[0]).toMatchObject({ group: { canChange: false } });
  });

  it('an option a guardian canceled is not offered; a closed day without a choice shows what the close did', () => {
    const entries = arrangeChildDay([options[0]!, { ...options[1]!, status: 'canceled' }, options[2]!], [choiceDay('g', 'one_of_three')]);
    expect(entries[0]!.kind === 'choice' && entries[0]!.options.map((o) => o.id)).toEqual(['plants', 'towels']);

    const closed = arrangeChildDay(
      [{ ...options[0]!, status: 'not_done', missedChoice: true }, { ...options[1]!, status: 'canceled', canceledReason: 'not_chosen' }],
      [choiceDay('g', 'one_of_three', { closedAt: `${DAY}T03:00:00Z` })],
    );
    expect(closed.map((entry) => [entry.kind, entry.id, entry.status])).toEqual([['occurrence', 'plants', 'not_done']]);
  });
});

describe('arrangeChildDay: order', () => {
  const tasks = [
    item('bath', '18:00', { group: 'o', position: 2 }),
    item('homework', '18:00', { group: 'o', position: 0 }),
    item('bag', '18:00', { group: 'o', position: 1 }),
  ];

  it("each task is an entry, in the guardians' order, then the child's; the \"Agora\" is the first not done", () => {
    const before = arrangeChildDay(tasks, [choiceDay('o', 'order')]);
    expect(before.map((entry) => entry.id)).toEqual(['homework', 'bag', 'bath']);
    expect(before[0]).toMatchObject({ group: { kind: 'order', index: 0, count: 3 } });
    expect(pickNowOccurrence(before, now('18:30'))?.id).toBe('homework');
    expect(pickNowOccurrence(before, now('17:00'))?.id).toBe('homework');

    const ordered = choiceDay('o', 'order', { childOrder: ['bath', 'bag', 'homework'], orderedAt: `${DAY}T20:00:00Z` });
    const after = arrangeChildDay(tasks, [ordered]);
    expect(after.map((entry) => entry.id)).toEqual(['bath', 'bag', 'homework']);
    expect(pickNowOccurrence(after, now('18:30'))?.id).toBe('bath');

    const bathDone = arrangeChildDay(tasks.map((task) => (task.id === 'bath' ? { ...task, status: 'done' as const } : task)), [ordered]);
    expect(pickNowOccurrence(bathDone, now('18:30'))?.id).toBe('bag');
    expect(dayProgress(bathDone)).toEqual({ done: 1, total: 3 });
  });

  it('tasks outside groups keep their place by time', () => {
    const entries = arrangeChildDay([item('dinner', '19:00'), ...tasks, item('lunch', '12:00')], [choiceDay('o', 'order')]);
    expect(entries.map((entry) => entry.id)).toEqual(['lunch', 'homework', 'bag', 'bath', 'dinner']);
  });
});

describe('countableOccurrences', () => {
  it('a one_of_three without a choice counts once; set-aside options never count', () => {
    const options = [item('a', '10:00', { group: 'g', position: 1 }), item('b', '10:00', { group: 'g', position: 0 }), item('c', '08:00')];
    expect(countableOccurrences(options, [choiceDay('g', 'one_of_three')]).map((o) => o.id).sort()).toEqual(['b', 'c']);
    const chosen = [{ ...options[0]!, status: 'canceled' as const, canceledReason: 'not_chosen' as const }, options[1]!, options[2]!];
    expect(
      countableOccurrences(chosen, [choiceDay('g', 'one_of_three', { chosenOccurrenceId: 'b', chosenAt: 'x' })])
        .map((o) => o.id)
        .sort(),
    ).toEqual(['b', 'c']);
    // An order group: every task counts.
    expect(countableOccurrences(options, [choiceDay('g', 'order')])).toHaveLength(3);
  });
});
