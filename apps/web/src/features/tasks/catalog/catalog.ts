// Reading the catalog: the items of a mode, the search, the groups by skill, and the form state an
// item fills in.
import { DEFAULT_SKILLS, type ChildMode, type Skill, type TaskSkill } from '@hackathon/core';
import { CATALOG_ITEMS, type CatalogItem, type CatalogKey } from '@/features/tasks/catalog/catalog-items';
import { toStepItems } from '@/features/tasks/lib/step-list';
import { newTaskState, type TaskFormState } from '@/features/tasks/lib/task-form-state';
import { messages } from '@/messages/pt-BR';

const ITEM_TEXTS: Record<CatalogKey, { title: string; steps: readonly string[] }> = messages.taskCatalog.items;

export const catalogTitle = (item: CatalogItem) => ITEM_TEXTS[item.key].title;
export const catalogSteps = (item: CatalogItem): readonly string[] => ITEM_TEXTS[item.key].steps;

/** The items for a child's mode, in the catalog's order. */
export function catalogFor(mode: ChildMode, items: readonly CatalogItem[] = CATALOG_ITEMS): CatalogItem[] {
  return items.filter((item) => item.modes.includes(mode));
}

/** Lower case, no accents, single spaces: "Pôr a mesa" and "por a  MESA" match. */
const normalize = (value: string) =>
  value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR').trim().replace(/\s+/g, ' ');

/** The items whose title has every word typed, in any order. An empty query keeps them all. */
export function searchCatalog(items: readonly CatalogItem[], query: string): CatalogItem[] {
  const words = normalize(query).split(' ').filter(Boolean);
  if (words.length === 0) return [...items];
  return items.filter((item) => {
    const title = normalize(catalogTitle(item));
    return words.every((word) => title.includes(word));
  });
}

export interface CatalogGroup {
  skillKey: string;
  items: CatalogItem[];
}

/** Groups by primary skill, in the order of the default skills; empty groups are left out. */
export function groupBySkill(items: readonly CatalogItem[]): CatalogGroup[] {
  return DEFAULT_SKILLS.map((skill) => ({ skillKey: skill.key, items: items.filter((item) => item.primarySkill === skill.key) })).filter(
    (group) => group.items.length > 0,
  );
}

/**
 * The form filled from an item: everything but the days, which the guardians choose. The skills come
 * already chosen (primary and secondary) by their keys; null (the category's) when a key is missing.
 */
export function catalogFormState(item: CatalogItem, childId: string, skills: readonly Skill[]): TaskFormState {
  const idOf = (key: string) => skills.find((skill) => skill.isDefault && skill.key === key)?.id;
  const primary = idOf(item.primarySkill);
  const secondary = item.secondarySkill ? idOf(item.secondarySkill) : undefined;
  let chosen: TaskSkill[] | null = null;
  if (primary && (!item.secondarySkill || secondary)) {
    chosen = [{ skillId: primary, isPrimary: true }, ...(secondary ? [{ skillId: secondary, isPrimary: false }] : [])];
  }
  return {
    ...newTaskState(childId),
    title: catalogTitle(item),
    icon: item.icon,
    category: item.category,
    steps: toStepItems(catalogSteps(item)),
    repeat: 'recurring',
    daysOfWeek: [],
    timeOfDay: item.timeOfDay,
    needsConfirmation: item.needsConfirmation,
    crystals: String(item.crystals),
    skills: chosen,
  };
}
