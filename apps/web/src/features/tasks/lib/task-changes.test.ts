import type { TaskDetail } from '@hackathon/core';
import { describe, expect, it } from 'vitest';
import { taskChanges } from '@/features/tasks/lib/task-changes';

const opened: TaskDetail = {
  id: 'task-1',
  childId: 'child-1',
  title: 'Arrumar a mochila',
  icon: 'backpack',
  category: 'school',
  needsConfirmation: false,
  confirmationReleasedBy: null,
  crystals: 15,
  timerMinutes: null,
  daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
  timeOfDay: '20:00',
  dueDate: null,
  choiceGroupId: null,
  status: 'active',
  version: 1,
  createdBy: 'guardian-1',
  updatedBy: null,
  updatedAt: '2026-12-22T10:00:00.000Z',
  steps: ['Separar os cadernos'],
  skills: [{ skillId: 'school', isPrimary: true }],
};

const changes = (current: Partial<TaskDetail>) => taskChanges(opened, { ...opened, version: 2, ...current }, 2026);

describe('taskChanges', () => {
  it('only the version moved: no lines', () => {
    expect(changes({})).toEqual([]);
  });

  it('time and crystals, as "from → to"', () => {
    expect(changes({ timeOfDay: '19:30', crystals: 20 })).toEqual(['Horário: 20:00 → 19:30', 'Cristais: 15 → 20']);
  });

  it('the days, described as the list describes them', () => {
    expect(changes({ daysOfWeek: [1, 3, 5] })).toEqual(['Quando: Todos os dias às 20:00 → Seg, Qua e Sex às 20:00']);
    // The same days in another order are not a change.
    expect(changes({ daysOfWeek: [6, 5, 4, 3, 2, 1, 0] })).toEqual([]);
  });

  it('recurring to once', () => {
    expect(changes({ daysOfWeek: [], dueDate: '2026-12-25' })).toEqual(['Quando: Todos os dias às 20:00 → Única · 25/12 às 20:00']);
  });

  it('title, icon, category, steps, skills, confirmation, timer and status, in the order of the form', () => {
    expect(
      changes({
        title: 'Arrumar a mochila cedo',
        icon: 'book',
        category: 'home',
        steps: ['Separar os cadernos', 'Fechar o zíper'],
        needsConfirmation: true,
        timerMinutes: 10,
        skills: [{ skillId: 'school', isPrimary: true }, { skillId: 'time', isPrimary: false }],
        status: 'paused',
      }),
    ).toEqual([
      'Título: Arrumar a mochila → Arrumar a mochila cedo',
      'Ícone mudou',
      'Categoria: Escola → Casa',
      'Etapas mudaram',
      'Conferência: sem → com',
      'Tempo sugerido: sem → 10 min',
      'Habilidades mudaram',
      'Situação: Ativa → Pausada',
    ]);
  });

  it('the same skills in another order are not a change', () => {
    const two = [{ skillId: 'school', isPrimary: true }, { skillId: 'time', isPrimary: false }];
    expect(taskChanges({ ...opened, skills: two }, { ...opened, skills: [...two].reverse() }, 2026)).toEqual([]);
  });
});
