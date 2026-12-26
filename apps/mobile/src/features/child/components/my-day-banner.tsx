import type { ChildMode, DayPeriod } from '@hackathon/core';
import { Image, type ImageSourcePropType } from 'react-native';

import { useTheme } from '@/theme/theme-provider';

// The illustrations of design/ilustracoes/banners-meu-dia, at @2x and @3x (Metro picks the density).
// require needs literal paths, so the table lists them all.
const BANNERS: Record<ChildMode, Record<DayPeriod, ImageSourcePropType>> = {
  child: {
    morning: require('@/assets/images/banners/banner-child-morning.png'),
    afternoon: require('@/assets/images/banners/banner-child-afternoon.png'),
    evening: require('@/assets/images/banners/banner-child-evening.png'),
    night: require('@/assets/images/banners/banner-child-night.png'),
  },
  teen: {
    morning: require('@/assets/images/banners/banner-teen-morning.png'),
    afternoon: require('@/assets/images/banners/banner-teen-afternoon.png'),
    evening: require('@/assets/images/banners/banner-teen-evening.png'),
    night: require('@/assets/images/banners/banner-teen-night.png'),
  },
};

/**
 * The proportion of the drawings (350 × 168, 1050 × 504 at @3x). Not a layout value: the image keeps its shape
 * at any width, so nothing of it is cut.
 */
const BANNER_ASPECT_RATIO = 1050 / 504;

/**
 * The illustration of the period and the mode at the top of "Meu dia" (ADR-008: an image, the text
 * outside it). Decorative: hidden from screen readers, and no text sits over it.
 */
export function MyDayBanner({ period, mode }: { period: DayPeriod; mode: ChildMode }) {
  const theme = useTheme();
  return (
    <Image
      testID={`my-day-banner-${mode}-${period}`}
      source={BANNERS[mode][period]}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      resizeMode="contain"
      style={{ width: '100%', height: undefined, aspectRatio: BANNER_ASPECT_RATIO, borderRadius: theme.radius['radius-lg'] }}
    />
  );
}
