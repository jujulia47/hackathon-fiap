import type { ChildMode, DayPeriod } from '@hackathon/core';
import { Image, type ImageRef } from 'expo-image';

// The map of each mode and period (design/ilustracoes/mapa, exported by scripts/build-map-images.mjs
// as WebP at @2x and @3x). require needs literal paths, so the table lists them all. Only this module
// knows them, and only the map's screens import it: the images are decoded when the map opens.
const MAP_IMAGES: Record<ChildMode, Record<DayPeriod, number>> = {
  child: {
    morning: require('@/assets/images/map/map-child-morning.webp'),
    afternoon: require('@/assets/images/map/map-child-afternoon.webp'),
    evening: require('@/assets/images/map/map-child-evening.webp'),
    night: require('@/assets/images/map/map-child-night.webp'),
  },
  teen: {
    morning: require('@/assets/images/map/map-teen-morning.webp'),
    afternoon: require('@/assets/images/map/map-teen-afternoon.webp'),
    evening: require('@/assets/images/map/map-teen-evening.webp'),
    night: require('@/assets/images/map/map-teen-night.webp'),
  },
};

export type MapImage = ImageRef | number;

/**
 * Decodes the map of the mode and the period, no wider than the screen in pixels (ADR-011: on
 * demand and at the right size). Metro already picks the @2x or @3x file by the phone's density.
 */
export function loadMapImage(mode: ChildMode, period: DayPeriod, maxWidth: number): Promise<MapImage> {
  return Image.loadAsync(MAP_IMAGES[mode][period], { maxWidth });
}
