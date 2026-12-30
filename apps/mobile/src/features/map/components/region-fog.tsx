import type { RegionFog as Fog } from '@hackathon/core';
import { useEffect, useEffectEvent, useState } from 'react';
import { Animated } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { useTheme } from '@/theme/theme-provider';

/** How thick each fog is at its center (it fades to nothing at the edge). Not layout values. */
const DENSITY: Record<Exclude<Fog, 'none'>, number> = { dense: 0.95, partial: 0.62, light: 0.3 };

export type RegionFogProps = {
  id: string;
  fog: Fog;
  /** The map's period is night: the night fog, over the indigo map. */
  night: boolean;
  /** The fog clears now, once (the region was just revealed): partial fog fading out. */
  revealing?: boolean;
  onRevealed?: () => void;
};

/**
 * The fog over a region (B5-3): a soft ellipse in react-native-svg, denser at the center, on top of
 * the illustration (ADR-008). Day fog by day, night fog at night (map-fog-*). Only the reveal moves:
 * the fog fades out once, in duration-base; with reduced motion it is simply gone.
 */
export function RegionFog({ id, fog, night, revealing = false, onRevealed }: RegionFogProps) {
  const theme = useTheme();
  const [opacity] = useState(() => new Animated.Value(1));
  const animate = revealing && !theme.reducedMotion;
  const duration = theme.durations['duration-base'];
  // The latest callback, without restarting the fade when the parent draws again.
  const revealed = useEffectEvent(() => onRevealed?.());

  useEffect(() => {
    if (!revealing) return;
    if (!animate) {
      revealed();
      return;
    }
    const animation = Animated.timing(opacity, { toValue: 0, duration, useNativeDriver: true });
    animation.start(({ finished }) => {
      if (finished) revealed();
    });
    return () => animation.stop();
  }, [revealing, animate, opacity, duration]);

  const shown: Exclude<Fog, 'none'> | null = fog === 'none' ? (animate ? 'partial' : null) : fog;
  if (!shown) return null;
  const color = theme.colors[night ? 'map-fog-night' : 'map-fog-day'];
  const gradient = `fog-${id}`;
  return (
    <Animated.View
      testID={`fog-${id}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: animate ? opacity : 1 }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={gradient} cx="50" cy="50" rx="50" ry="50" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={color} stopOpacity={DENSITY[shown]} />
            <Stop offset="0.65" stopColor={color} stopOpacity={DENSITY[shown] * 0.8} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse testID={`fog-${id}-${shown}`} cx="50" cy="50" rx="50" ry="50" fill={`url(#${gradient})`} />
      </Svg>
    </Animated.View>
  );
}
