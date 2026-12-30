import type { ChildMode, DayPeriod } from '@hackathon/core';
import { useEffect, useState } from 'react';
import { PixelRatio, useWindowDimensions } from 'react-native';

import { loadMapImage, type MapImage } from '@/features/map/lib/map-images';

export interface ShownMapImage {
  /** Which map this is: "child-morning". */
  key: string;
  image: MapImage;
}

/**
 * The map of the mode and the period, loaded on demand at the screen's width. The last request
 * wins (ADR-011): when the period changes quickly, a load that answers late is dropped, and the
 * map shown never goes back to an older period. The previous map stays until the new one is ready,
 * so the screen never flashes empty; failed: null with failed set.
 */
export function useMapImage(mode: ChildMode, period: DayPeriod) {
  const { width } = useWindowDimensions();
  const maxWidth = Math.ceil(width * PixelRatio.get());
  const [shown, setShown] = useState<ShownMapImage | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    const key = `${mode}-${period}`;
    loadMapImage(mode, period, maxWidth).then(
      (image) => {
        if (!current) return;
        setShown({ key, image });
        setFailed(false);
      },
      () => {
        if (current) setFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [mode, period, maxWidth]);

  return { shown, failed, wanted: `${mode}-${period}` };
}
