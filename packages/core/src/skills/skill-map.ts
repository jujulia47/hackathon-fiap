// The map (B5-3): each active skill is a region covered by fog by its level (ADR-008, product
// decisions): with help = dense fog, with a reminder = partial fog, alone = revealed. When the level
// goes down, a very light fog comes back and the region stays visible, until it moves up again.
import type { SkillLevel } from './skill-level';

/** At most 8 regions on a child's map (decisoes-de-produto); the rest shows only in the list. */
export const MAX_MAP_REGIONS = 8;

export const REGION_FOGS = ['dense', 'partial', 'light', 'none'] as const;
export type RegionFog = (typeof REGION_FOGS)[number];

const FOG_OF_LEVEL: Record<SkillLevel, RegionFog> = { with_help: 'dense', with_reminder: 'partial', independent: 'none' };

/** The fog over a skill's region: by the level, or light after the level went down. */
export function regionFog(level: SkillLevel, levelDropped: boolean): RegionFog {
  return levelDropped ? 'light' : FOG_OF_LEVEL[level];
}

/**
 * Places the skills on the map's slots, at most MAX_MAP_REGIONS: a default skill (by its key) on its
 * own slot, when the layout has one; the others (the family's own) on the free slots, in the list's
 * order (the ones with no key of their own first, then those left by defaults not on this map).
 * Returns the placed skills with their slot and the ones left out (the list still shows them).
 */
export function placeOnMap<S extends { key: string | null }, Slot extends { id: string; skillKey: string | null }>(
  skills: readonly S[],
  slots: readonly Slot[],
): { placed: { skill: S; slot: Slot }[]; left: S[] } {
  const usable = slots.slice(0, MAX_MAP_REGIONS);
  const taken = new Set<string>();
  const placed: { skill: S; slot: Slot }[] = [];
  const waiting: S[] = [];
  for (const skill of skills) {
    const own = skill.key === null ? undefined : usable.find((slot) => slot.skillKey === skill.key && !taken.has(slot.id));
    if (own) {
      taken.add(own.id);
      placed.push({ skill, slot: own });
    } else {
      waiting.push(skill);
    }
  }
  const usedKeys = new Set(placed.map(({ skill }) => skill.key));
  // Free slots: the ones of no default skill first, then those of the defaults not on this map.
  const free = [...usable.filter((slot) => slot.skillKey === null), ...usable.filter((slot) => slot.skillKey !== null && !usedKeys.has(slot.skillKey))].filter(
    (slot) => !taken.has(slot.id),
  );
  const left: S[] = [];
  for (const skill of waiting) {
    const slot = free.shift();
    if (slot) placed.push({ skill, slot });
    else left.push(skill);
  }
  return { placed, left };
}
