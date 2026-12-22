import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES_CONFIG } from '../rules-config';
import { taskDraftToInput, validateTaskDraft, type TaskDraft } from './task-draft';

const TODAY = '2026-12-22';
const config = DEFAULT_RULES_CONFIG;

const draft = (overrides: Partial<TaskDraft> = {}): TaskDraft => ({
  childId: 'child-1',
  title: 'Arrumar a mochila',
  icon: 'backpack',
  category: 'school',
  steps: [],
  repeat: 'recurring',
  daysOfWeek: [1, 3, 5],
  dueDate: null,
  timeOfDay: '18:00',
  needsConfirmation: false,
  crystals: 3,
  timerMinutes: null,
  skills: null,
  ...overrides,
});

const problems = (overrides: Partial<TaskDraft>, savedDueDate?: string | null) =>
  validateTaskDraft(draft(overrides), { today: TODAY, savedDueDate });

describe('validateTaskDraft', () => {
  it('a complete draft has no problems', () => {
    expect(problems({})).toEqual([]);
  });

  it('child, icon and category are required', () => {
    expect(problems({ childId: null, icon: null, category: null })).toEqual([
      { field: 'child', problem: 'required' },
      { field: 'icon', problem: 'required' },
      { field: 'category', problem: 'required' },
    ]);
  });

  it(`title: required after trimming, at most ${config.taskTitleMaxLength} characters`, () => {
    expect(problems({ title: '   ' })).toEqual([{ field: 'title', problem: 'required' }]);
    expect(problems({ title: 'a'.repeat(config.taskTitleMaxLength) })).toEqual([]);
    // Spaces at the ends do not count, as in the database.
    expect(problems({ title: `  ${'a'.repeat(config.taskTitleMaxLength)}  ` })).toEqual([]);
    expect(problems({ title: 'a'.repeat(config.taskTitleMaxLength + 1) })).toEqual([{ field: 'title', problem: 'too_long' }]);
    // Counted in characters: an emoji is one.
    expect(problems({ title: '🎒'.repeat(config.taskTitleMaxLength) })).toEqual([]);
  });

  it(`steps: at most ${config.taskStepsMax}, each 1 to ${config.taskStepMaxLength} characters`, () => {
    expect(problems({ steps: Array.from({ length: config.taskStepsMax }, (_, i) => `Etapa ${i}`) })).toEqual([]);
    expect(problems({ steps: Array.from({ length: config.taskStepsMax + 1 }, (_, i) => `Etapa ${i}`) })).toEqual([
      { field: 'steps', problem: 'too_many' },
    ]);
    expect(problems({ steps: ['Separar', '  ', 'a'.repeat(config.taskStepMaxLength + 1), 'a'.repeat(config.taskStepMaxLength)] })).toEqual([
      { field: 'step', problem: 'required', index: 1 },
      { field: 'step', problem: 'too_long', index: 2 },
    ]);
  });

  it('recurring: at least one day, each 0 to 6, without repeats', () => {
    expect(problems({ daysOfWeek: [] })).toEqual([{ field: 'days', problem: 'required' }]);
    expect(problems({ daysOfWeek: [1, 7] })).toEqual([{ field: 'days', problem: 'invalid' }]);
    expect(problems({ daysOfWeek: [2, 2] })).toEqual([{ field: 'days', problem: 'invalid' }]);
    // A due date left over from the other choice does not matter.
    expect(problems({ dueDate: '2020-01-01' })).toEqual([]);
  });

  it('once: a real date, not in the past, unless an edit keeps the saved one', () => {
    const once = { repeat: 'once' as const, daysOfWeek: [1, 2] };
    expect(problems({ ...once, dueDate: TODAY })).toEqual([]);
    expect(problems({ ...once, dueDate: null })).toEqual([{ field: 'dueDate', problem: 'required' }]);
    expect(problems({ ...once, dueDate: '2026-02-30' })).toEqual([{ field: 'dueDate', problem: 'invalid' }]);
    expect(problems({ ...once, dueDate: '2026-12-21' })).toEqual([{ field: 'dueDate', problem: 'in_the_past' }]);
    expect(problems({ ...once, dueDate: '2026-12-21' }, '2026-12-21')).toEqual([]);
    expect(problems({ ...once, dueDate: '2026-12-20' }, '2026-12-21')).toEqual([{ field: 'dueDate', problem: 'in_the_past' }]);
  });

  it('time of day: HH:mm', () => {
    expect(problems({ timeOfDay: '' })).toEqual([{ field: 'timeOfDay', problem: 'required' }]);
    expect(problems({ timeOfDay: '24:00' })).toEqual([{ field: 'timeOfDay', problem: 'invalid' }]);
    expect(problems({ timeOfDay: '7:30' })).toEqual([{ field: 'timeOfDay', problem: 'invalid' }]);
  });

  it(`crystals: a whole number from 0 to ${config.crystalsMax}`, () => {
    expect(problems({ crystals: 0 })).toEqual([]);
    expect(problems({ crystals: config.crystalsMax })).toEqual([]);
    expect(problems({ crystals: config.crystalsMax + 1 })).toEqual([{ field: 'crystals', problem: 'out_of_range' }]);
    expect(problems({ crystals: -1 })).toEqual([{ field: 'crystals', problem: 'out_of_range' }]);
    expect(problems({ crystals: 1.5 })).toEqual([{ field: 'crystals', problem: 'not_whole_number' }]);
    expect(problems({ crystals: Number.NaN })).toEqual([{ field: 'crystals', problem: 'not_whole_number' }]);
  });

  it(`timer: none, or a whole number of minutes from 1 to ${config.timerMinutesMax}`, () => {
    expect(problems({ timerMinutes: 15 })).toEqual([]);
    expect(problems({ timerMinutes: config.timerMinutesMax })).toEqual([]);
    expect(problems({ timerMinutes: config.timerMinutesMax + 1 })).toEqual([{ field: 'timerMinutes', problem: 'out_of_range' }]);
    expect(problems({ timerMinutes: 0 })).toEqual([{ field: 'timerMinutes', problem: 'out_of_range' }]);
    expect(problems({ timerMinutes: Number.NaN })).toEqual([{ field: 'timerMinutes', problem: 'not_whole_number' }]);
  });

  it(`skills: 1 to ${config.taskSkillsMax}, without repeats, exactly one primary`, () => {
    const skill = (skillId: string, isPrimary = false) => ({ skillId, isPrimary });
    expect(problems({ skills: [skill('a', true), skill('b'), skill('c')] })).toEqual([]);
    expect(problems({ skills: [] })).toEqual([{ field: 'skills', problem: 'required' }]);
    expect(problems({ skills: [skill('a', true), skill('b'), skill('c'), skill('d')] })).toEqual([{ field: 'skills', problem: 'too_many' }]);
    expect(problems({ skills: [skill('a', true), skill('a')] })).toEqual([{ field: 'skills', problem: 'invalid' }]);
    expect(problems({ skills: [skill('a'), skill('b')] })).toEqual([{ field: 'skills', problem: 'one_primary' }]);
    expect(problems({ skills: [skill('a', true), skill('b', true)] })).toEqual([{ field: 'skills', problem: 'one_primary' }]);
  });

  it('lists the problems in the order of the form', () => {
    expect(problems({ title: '', daysOfWeek: [], crystals: -1 }).map((error) => error.field)).toEqual(['title', 'days', 'crystals']);
  });
});

describe('taskDraftToInput', () => {
  it('recurring: trimmed texts, sorted days, no due date, no skills when the category decides', () => {
    expect(
      taskDraftToInput(draft({ title: '  Arrumar   a mochila ', steps: [' Separar  os cadernos '], daysOfWeek: [5, 1, 3], dueDate: '2027-01-01' })),
    ).toEqual({
      childId: 'child-1',
      title: 'Arrumar a mochila',
      icon: 'backpack',
      category: 'school',
      needsConfirmation: false,
      crystals: 3,
      timerMinutes: null,
      daysOfWeek: [1, 3, 5],
      dueDate: null,
      timeOfDay: '18:00',
      steps: ['Separar os cadernos'],
    });
  });

  it('once, editing: the id, no days, and the primary skill first', () => {
    const input = taskDraftToInput(
      draft({
        id: 'task-1',
        repeat: 'once',
        dueDate: '2026-12-25',
        skills: [
          { skillId: 'b', isPrimary: false },
          { skillId: 'a', isPrimary: true },
        ],
      }),
    );
    expect(input).toMatchObject({ id: 'task-1', daysOfWeek: [], dueDate: '2026-12-25' });
    expect(input.skills).toEqual([
      { skillId: 'a', isPrimary: true },
      { skillId: 'b', isPrimary: false },
    ]);
  });
});
