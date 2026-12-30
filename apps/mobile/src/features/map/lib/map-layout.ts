// Where the regions sit on the map (B5-3): kept here, not in the image (ADR-008), as fractions of
// the drawing (390 × 520), so they hold at any screen width. Each default skill has the landmark that
// fits it; two slots are free for the family's own skills (placeOnMap fills them first, then the
// slots of the defaults the child does not have). The same places in the child's map and the atlas.

/** The drawing's proportion (390 × 520; the @3x export is 1170 × 1560). */
export const MAP_ASPECT_RATIO = 390 / 520;

export interface MapSlot {
  id: string;
  /** The default skill this landmark belongs to; null for a free slot. */
  skillKey: string | null;
  /** The center of the region, as fractions of the drawing's width and height. */
  x: number;
  y: number;
}

/** Top to bottom: the order TalkBack reads the regions in. */
export const MAP_SLOTS: readonly MapSlot[] = [
  { id: 'school', skillKey: 'school', x: 0.66, y: 0.19 }, // the school with the bell, under the summit
  { id: 'time', skillKey: 'time', x: 0.27, y: 0.32 }, // the clock tower
  { id: 'free-1', skillKey: null, x: 0.83, y: 0.36 }, // the meadow by the river
  { id: 'home', skillKey: 'home', x: 0.68, y: 0.48 }, // the cabin with the chimney
  { id: 'organization', skillKey: 'organization', x: 0.28, y: 0.63 }, // the tent and the backpack
  { id: 'money', skillKey: 'money', x: 0.64, y: 0.76 }, // the fountain and the chest
  { id: 'free-2', skillKey: null, x: 0.14, y: 0.89 }, // the little house at the start of the trail
  { id: 'self_care', skillKey: 'self_care', x: 0.62, y: 0.93 }, // the lake
];

/** The width of a region's box (its fog and its button), as a fraction of the map's width. */
export const REGION_WIDTH = 0.42;
/** The height of a region's fog, as a fraction of the map's height. */
export const FOG_HEIGHT = 0.2;

/** The left edge of a box of the given width centered on x, kept inside the map. */
export function boxLeft(x: number, width: number): number {
  return Math.min(Math.max(x - width / 2, 0), 1 - width);
}
