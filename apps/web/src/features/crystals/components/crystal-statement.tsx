'use client';

import { groupCrystalStatement, type CrystalEntry, type CrystalSummary } from '@hackathon/core';
import { Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cardSurface } from '@/components/ui/card';
import { cx } from '@/components/ui/class-names';
import { CrystalChip } from '@/components/ui/crystal-chip';
import { dividedItem } from '@/components/ui/divider';
import { EmptyState } from '@/components/ui/empty-state';
import { crystalRows, type CrystalRowView } from '@/features/crystals/lib/crystal-labels';
import { messages } from '@/messages/pt-BR';

const text = messages.children.crystals;

export interface CrystalStatementProps {
  childName: string;
  /** The family's timezone: the dates show in it. */
  timeZone: string;
  summary: CrystalSummary;
  /** Every page read so far, newest first. */
  entries: CrystalEntry[];
  hasMore: boolean;
  loadingMore: boolean;
  onMore: () => void;
}

/** One row: icon, what, who and when, and the amount with its sign (no color of failure). */
function Row({ row }: { row: CrystalRowView }) {
  return (
    <div
      data-crystal-entry={row.id}
      className={cx('flex flex-col gap-2', row.absorbed && 'rounded-md border-thick border-dashed border-gold bg-gold-surface p-3')}
    >
      <div className="flex items-start gap-3">
        <Icon name={row.icon} className="mt-1 size-icon-md shrink-0 text-ink-muted" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p data-crystal-title className="text-body font-bold text-ink">{row.title}</p>
          <p className="text-label text-ink-muted">
            {row.author} · <time dateTime={row.createdAt}>{row.when}</time>
          </p>
        </div>
        <p className="shrink-0 text-body-lg font-bold text-gold-ink">
          <span aria-hidden="true">{row.amount}</span>
          <span className="sr-only">{row.amountLabel}</span>
        </p>
      </div>
      {row.absorbed ? <p className="text-label text-ink">{row.absorbed}</p> : null}
    </div>
  );
}

/**
 * The child's crystals for the guardians (B4-7): the balance, the crystals on the way apart (not
 * spendable yet), and every entry with its author. A correction the balance did not cover shows its
 * two entries together, the family's adjustment highlighted with why it exists.
 */
export function CrystalStatement({ childName, timeZone, summary, entries, hasMore, loadingMore, onMore }: CrystalStatementProps) {
  const lines = groupCrystalStatement(entries);
  return (
    <div className="flex flex-col gap-4">
      <dl className={cx(cardSurface, 'flex flex-wrap items-start gap-6')}>
        <div className="flex flex-col gap-2">
          <dt className="text-label text-ink-muted">{text.balance}</dt>
          <dd>
            <CrystalChip amount={summary.balance} size="lg" />
          </dd>
        </div>
        {summary.onTheWay > 0 ? (
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <dt className="text-label text-ink-muted">{text.onTheWay}</dt>
            <dd className="flex flex-col items-start gap-2">
              <CrystalChip amount={summary.onTheWay} variant="pending" />
              <span className="text-caption text-ink-muted">{text.onTheWayHint(childName)}</span>
            </dd>
          </div>
        ) : null}
      </dl>
      <h3 className="text-body-lg font-bold">{text.statement}</h3>
      {lines.length === 0 ? (
        <EmptyState icon="crystal" headingLevel={4} title={text.empty} description={text.emptyDescription(childName)} className={cardSurface} />
      ) : (
        <ul className={cx(cardSurface, 'flex flex-col p-0')}>
          {lines.map((line) => (
            <li key={line.id} className={cx(dividedItem, 'flex flex-col gap-3 p-4')}>
              {crystalRows(line, childName, timeZone).map((row) => (
                <Row key={row.id} row={row} />
              ))}
            </li>
          ))}
        </ul>
      )}
      {hasMore ? (
        <Button variant="secondary" className="self-start" onClick={onMore} loading={loadingMore} loadingText={text.loadingMore}>
          {text.more}
        </Button>
      ) : null}
    </div>
  );
}
