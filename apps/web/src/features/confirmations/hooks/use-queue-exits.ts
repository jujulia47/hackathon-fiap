'use client';

import { confirmationExit, leftTheQueue, type ConfirmationExit, type ConfirmationItem } from '@hackathon/core';
import { useCallback, useEffect, useEffectEvent, useRef } from 'react';
import { useListConfirmationOutcomesMutation } from '@/lib/store';

export interface QueueExit {
  item: ConfirmationItem;
  exit: ConfirmationExit;
}

export interface QueueExitsOptions {
  /** The calling guardian: an approval of theirs in another tab says "Você". */
  myProfileId: string | null;
  /**
   * The items left, at once (before the reason is known), with the queue as it was, in the page's
   * order: the screen moves the focus if it was on one of them.
   */
  onLeave: (left: ConfirmationItem[], before: ConfirmationItem[]) => void;
  /** Why each one left, once read (a failed read says gone). */
  onExplained: (exits: QueueExit[]) => void;
}

/**
 * Watches the live queue (B4-2): when items leave it and this tab did not do it (another guardian,
 * another tab, the 24h approval, a revision, a cancel), it says which and, after reading where they
 * stand now, why. markHandled(ids) is called before this tab's own actions, which have their own
 * Toast and focus; forget(ids) when such an action failed.
 */
export function useQueueExits(items: ConfirmationItem[] | null, { myProfileId, onLeave, onExplained }: QueueExitsOptions) {
  const previous = useRef<ConfirmationItem[] | null>(null);
  const handled = useRef(new Set<string>());
  const [readOutcomes] = useListConfirmationOutcomesMutation();

  const leave = useEffectEvent((left: ConfirmationItem[], before: ConfirmationItem[]) => onLeave(left, before));
  const explain = useEffectEvent((exits: QueueExit[]) => onExplained(exits));
  const me = useEffectEvent(() => myProfileId);

  useEffect(() => {
    if (!items) return;
    const before = previous.current;
    previous.current = items;
    if (!before) return;
    // This tab's own actions were announced already: each is skipped once.
    const ids = leftTheQueue(before, items).filter((id) => !handled.current.delete(id));
    if (ids.length === 0) return;
    const left = before.filter((item) => ids.includes(item.id));
    leave(left, before);
    void readOutcomes(ids)
      .unwrap()
      .then(
        (outcomes) => left.map((item) => ({ item, exit: confirmationExit(outcomes.find((o) => o.occurrenceId === item.id), me()) })),
        () => left.map((item) => ({ item, exit: { reason: 'gone' } as ConfirmationExit | null })),
      )
      .then((entries) => {
        // Back in the queue meanwhile (exit null): nothing to say about it.
        const exits = entries.flatMap(({ item, exit }) => (exit ? [{ item, exit }] : []));
        if (exits.length > 0) explain(exits);
      });
  }, [items, readOutcomes]);

  const markHandled = useCallback((ids: readonly string[]) => {
    for (const id of ids) handled.current.add(id);
  }, []);
  const forget = useCallback((ids: readonly string[]) => {
    for (const id of ids) handled.current.delete(id);
  }, []);
  return { markHandled, forget };
}
