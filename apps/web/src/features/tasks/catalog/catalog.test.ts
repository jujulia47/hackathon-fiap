import { DEFAULT_SKILLS, validateTaskDraft } from '@hackathon/core';
import { describe, expect, it } from 'vitest';
import { CATALOG_ITEMS } from '@/features/tasks/catalog/catalog-items';
import { catalogFor, catalogFormState, catalogSteps, catalogTitle, groupBySkill, searchCatalog } from '@/features/tasks/catalog/catalog';
import { draftOf } from '@/features/tasks/lib/task-form-state';
import { isTaskIconKey } from '@/features/tasks/lib/task-icon';
import { messages } from '@/messages/pt-BR';
import { FAKE_SKILLS } from '@/testing/fake-repositories';

const skillByKey = new Map(DEFAULT_SKILLS.map((skill) => [skill.key, skill]));

describe('catalog data', () => {
  it('has texts for every item and no text without an item', () => {
    expect(CATALOG_ITEMS.map((item) => item.key).sort()).toEqual(Object.keys(messages.taskCatalog.items).sort());
    expect(new Set(CATALOG_ITEMS.map((item) => item.key)).size).toBe(CATALOG_ITEMS.length);
  });

  it.each(CATALOG_ITEMS.map((item) => [item.key, item] as const))('%s: skills exist and fit its modes', (_key, item) => {
    for (const key of [item.primarySkill, item.secondarySkill].filter((value): value is string => Boolean(value))) {
      const skill = skillByKey.get(key);
      expect(skill, `skill ${key}`).toBeDefined();
      for (const mode of item.modes) expect(skill?.modes).toContain(mode);
    }
    expect(item.secondarySkill).not.toBe(item.primarySkill);
  });

  it.each(CATALOG_ITEMS.map((item) => [item.key, item] as const))('%s: icon, 2 to 4 short steps, 5 to 25 crystals, within the limits', (_key, item) => {
    expect(isTaskIconKey(item.icon)).toBe(true);
    expect(catalogSteps(item).length).toBeGreaterThanOrEqual(2);
    expect(catalogSteps(item).length).toBeLessThanOrEqual(4);
    expect(item.crystals).toBeGreaterThanOrEqual(5);
    expect(item.crystals).toBeLessThanOrEqual(25);
    expect(item.modes.length).toBeGreaterThan(0);
    // The form filled from the item, with a day chosen, passes the same checks as save_task.
    const state = { ...catalogFormState(item, 'child-1', FAKE_SKILLS), daysOfWeek: [1] };
    expect(validateTaskDraft(draftOf(state), { today: '2026-12-22' })).toEqual([]);
  });
});

describe('catalog by mode', () => {
  it('a child sees only the child items, a teen only the teen items', () => {
    const child = catalogFor('child');
    const teen = catalogFor('teen');
    expect(child).toHaveLength(14);
    expect(teen).toHaveLength(13);
    expect(child.every((item) => item.modes.includes('child'))).toBe(true);
    expect(teen.map(catalogTitle)).toContain('Controlar a mesada');
    expect(child.map(catalogTitle)).not.toContain('Controlar a mesada');
  });

  it('groups by primary skill in the order of the default skills', () => {
    expect(groupBySkill(catalogFor('child')).map((group) => group.skillKey)).toEqual(['self_care', 'organization', 'home', 'school', 'time']);
    expect(groupBySkill(catalogFor('teen')).map((group) => group.skillKey)).toEqual(['self_care', 'organization', 'home', 'school', 'time', 'money']);
  });
});

describe('searchCatalog', () => {
  const child = catalogFor('child');

  it('ignores case, accents and extra spaces; every word must be in the title', () => {
    expect(searchCatalog(child, 'por a  MESA').map(catalogTitle)).toEqual(['Pôr a mesa']);
    expect(searchCatalog(child, 'mochila').map(catalogTitle)).toEqual(['Preparar a mochila']);
    expect(searchCatalog(child, 'horário').map(catalogTitle)).toEqual(['Acordar no horário', 'Dormir no horário']);
    expect(searchCatalog(child, 'dormir horario').map(catalogTitle)).toEqual(['Dormir no horário']);
  });

  it('an empty query keeps every item; no match is an empty list', () => {
    expect(searchCatalog(child, '   ')).toHaveLength(child.length);
    expect(searchCatalog(child, 'foguete')).toEqual([]);
  });
});

describe('catalogFormState', () => {
  const item = CATALOG_ITEMS.find((entry) => entry.key === 'packBackpack')!;

  it('fills everything but the days, with both skills already chosen', () => {
    const state = catalogFormState(item, 'child-1', FAKE_SKILLS);
    expect({ ...state, steps: state.steps.map((step) => step.text) }).toEqual({
      childId: 'child-1',
      title: 'Preparar a mochila',
      icon: 'backpack',
      category: 'school',
      steps: ['Olhar a agenda de amanhã', 'Guardar cadernos e livros', 'Colocar o estojo', 'Deixar a mochila perto da porta'],
      repeat: 'recurring',
      daysOfWeek: [],
      dueDate: '',
      timeOfDay: '20:00',
      needsConfirmation: true,
      crystals: '10',
      timerOn: false,
      timerMinutes: '',
      skills: [
        { skillId: 'skill-organization', isPrimary: true },
        { skillId: 'skill-school', isPrimary: false },
      ],
    });
  });

  it('a skill key the family does not have leaves the choice to the category', () => {
    const withoutSchool = FAKE_SKILLS.filter((skill) => skill.key !== 'school');
    expect(catalogFormState(item, 'child-1', withoutSchool).skills).toBeNull();
  });
});
