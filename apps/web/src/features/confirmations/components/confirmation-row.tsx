'use client';

import type { ConfirmationItem, Mark } from '@hackathon/core';
import type { IconName } from '@/components/icons';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cardSurface } from '@/components/ui/card';
import { CategorySquare } from '@/components/ui/category-square';
import { Checkbox } from '@/components/ui/checkbox';
import { cx } from '@/components/ui/class-names';
import { CrystalChip } from '@/components/ui/crystal-chip';
import { completedAtLabel } from '@/features/confirmations/lib/confirmation-labels';
import { taskIconName } from '@/lib/task-icon';
import { messages } from '@/messages/pt-BR';

const text = messages.confirmations;

/** The support marks of the design system: footprint (forest), bell (gold), hand (dusk). */
const MARK_BADGES: Record<Mark, { variant: BadgeVariant; icon: IconName }> = {
  independent: { variant: 'success', icon: 'footprint' },
  reminded: { variant: 'pending', icon: 'bell' },
  helped: { variant: 'help', icon: 'hand' },
};

/** Ids of the controls of a row, so the screen can move the focus to them. */
export const confirmButtonId = (occurrenceId: string) => `confirm-${occurrenceId}`;
export const revisionButtonId = (occurrenceId: string) => `revision-${occurrenceId}`;

export interface ConfirmationRowProps {
  item: ConfirmationItem;
  timeZone: string;
  now?: Date;
  selected: boolean;
  onSelectedChange: (selected: boolean) => void;
  /** This item is being confirmed: its button shows the spinner. */
  confirming: boolean;
  /** Another action is running (a batch): the buttons wait. */
  busy: boolean;
  onConfirm: () => void;
  onRequestRevision: () => void;
}

/**
 * One item of the queue: the checkbox (named by the task, described by when it was completed), the
 * category square, the mark approving gives, the crystals on the way, "Confirmar" and "Pedir revisão".
 */
export function ConfirmationRow({
  item,
  timeZone,
  now,
  selected,
  onSelectedChange,
  confirming,
  busy,
  onConfirm,
  onRequestRevision,
}: ConfirmationRowProps) {
  const mark = MARK_BADGES[item.expectedMark];
  const title = item.task.title;
  return (
    <li data-occurrence-id={item.id} className={cx('flex flex-col gap-3 sm:flex-row sm:items-center', cardSurface)}>
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <CategorySquare category={item.task.category} icon={taskIconName(item.task)} className="mt-2" />
        <div className="flex min-w-0 flex-col gap-2">
          <Checkbox
            label={<span className="font-bold">{title}</span>}
            description={completedAtLabel(item.awaitingConfirmationSince, timeZone, now)}
            checked={selected}
            disabled={busy}
            onChange={(event) => onSelectedChange(event.target.checked)}
          />
          <p className="flex flex-wrap items-center gap-2">
            <span className="sr-only">{text.markPrefix}</span>
            <Badge variant={mark.variant} icon={mark.icon}>
              {text.marks[item.expectedMark]}
            </Badge>
            <CrystalChip amount={item.crystals} variant="pending" />
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {/* The visible word, then the task for screen readers: the name says which item it acts on
            and starts with what is seen ("Confirmar Arrumar a mochila"). */}
        <Button
          id={confirmButtonId(item.id)}
          loading={confirming}
          loadingText={text.confirmSending}
          disabled={busy && !confirming}
          onClick={onConfirm}
        >
          {text.confirm}
          <span className="sr-only"> {title}</span>
        </Button>
        <Button id={revisionButtonId(item.id)} variant="secondary" disabled={busy} onClick={onRequestRevision}>
          {text.requestRevision}
          <span className="sr-only"> {title}</span>
        </Button>
      </div>
    </li>
  );
}
