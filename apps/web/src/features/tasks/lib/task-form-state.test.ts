import { validateTaskDraft } from '@hackathon/core';
import { describe, expect, it } from 'vitest';
import { toStepItems } from '@/features/tasks/lib/step-list';
import { draftErrorMessage, draftOf, newTaskState, sameFormState } from '@/features/tasks/lib/task-form-state';

describe('task form state', () => {
  it('an empty number field is a problem, not 0', () => {
    const draft = draftOf({ ...newTaskState('child-1'), crystals: '' });
    expect(draft.crystals).toBeNaN();
    expect(validateTaskDraft(draft, { today: '2026-12-22' }).map(draftErrorMessage)).toContain('Use um número inteiro de cristais.');
  });

  it('the timer counts only while its switch is on', () => {
    expect(draftOf({ ...newTaskState(null), timerOn: false, timerMinutes: '10' }).timerMinutes).toBeNull();
    expect(draftOf({ ...newTaskState(null), timerOn: true, timerMinutes: '10' }).timerMinutes).toBe(10);
  });

  it('unsaved changes: the values count, the steps\' keys do not', () => {
    const base = { ...newTaskState('child-1'), steps: toStepItems(['A']) };
    expect(sameFormState(base, { ...base, steps: toStepItems(['A']) })).toBe(true);
    expect(sameFormState(base, { ...base, title: 'Nova' })).toBe(false);
    expect(sameFormState(base, { ...base, steps: toStepItems(['A', '']) })).toBe(false);
  });

  it('messages by field, with the step position', () => {
    expect(draftErrorMessage({ field: 'step', problem: 'required', index: 2 })).toBe('Escreva a etapa 3 ou remova.');
    expect(draftErrorMessage({ field: 'title', problem: 'too_long' })).toBe('Use até 80 caracteres.');
    expect(draftErrorMessage({ field: 'dueDate', problem: 'in_the_past' })).toBe('Escolha hoje ou uma data futura.');
  });
});
