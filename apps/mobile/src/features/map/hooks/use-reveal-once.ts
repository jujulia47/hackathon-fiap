import { useCallback, useEffect, useRef, useState } from 'react';

import { revealedSkills, saveRevealedSkills } from '@/features/map/lib/reveal-storage';

/**
 * Which revealed regions still owe their reveal on this phone (played once). ready is false while
 * the phone's record is read: the map waits for it, so a region already seen never flashes its fog.
 * done(id) records a region whose reveal was shown (or skipped, with reduced motion).
 */
export function useRevealOnce(childId: string, revealed: readonly string[]) {
  const [seen, setSeen] = useState<Set<string> | null>(null);
  const seenRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let current = true;
    void revealedSkills(childId).then((ids) => {
      if (!current) return;
      seenRef.current = ids;
      setSeen(ids);
    });
    return () => {
      current = false;
    };
  }, [childId]);

  const done = useCallback(
    (id: string) => {
      if (seenRef.current.has(id)) return;
      const next = new Set(seenRef.current).add(id);
      seenRef.current = next;
      setSeen(next);
      void saveRevealedSkills(childId, next);
    },
    [childId],
  );

  const pending = seen ? new Set(revealed.filter((id) => !seen.has(id))) : new Set<string>();
  return { ready: seen !== null, pending, done };
}
