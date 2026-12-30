'use client';

import type { SkillProgressEntry, SkillResult } from '@hackathon/core';
import { MARK_ICONS, skillIconName } from '@hackathon/icons';
import { Icon } from '@/components/icons';
import { cardSurface } from '@/components/ui/card';
import { cx } from '@/components/ui/class-names';
import { dividedItem } from '@/components/ui/divider';
import { EmptyState } from '@/components/ui/empty-state';
import { skillRow, type SkillRowView } from '@/features/skills/lib/skill-labels';
import { messages } from '@/messages/pt-BR';

const text = messages.children.skills;

/** Each mark's look (Design System, FootprintTrail): color and icon together, never color alone. */
const LOOKS: Record<Exclude<SkillResult, 'not_done'>, string> = {
  independent: 'border-forest bg-forest text-on-forest',
  reminded: 'border-gold bg-gold-surface text-gold-ink',
  helped: 'border-dusk bg-dusk-surface text-dusk-ink',
};

/**
 * One footprint: the foot, the bell or the hand on its color; not done is an empty outline in
 * line-strong (neutral, never red). A half footprint (secondary skill) is status-mark instead of
 * icon-lg, with the small icon.
 */
function Footprint({ result, half }: { result: SkillResult; half: boolean }) {
  const size = half ? 'size-status-mark' : 'size-icon-lg';
  if (result === 'not_done') {
    return <span data-footprint={result} className={cx('block shrink-0 rounded-pill border-thick border-line-strong', size)} />;
  }
  return (
    <span data-footprint={result} className={cx('flex shrink-0 items-center justify-center rounded-pill border-thick', size, LOOKS[result])}>
      <Icon name={MARK_ICONS[result]} className={half ? 'size-icon-sm' : 'size-icon-md'} />
    </span>
  );
}

const STEP_HEIGHTS = ['h-2', 'h-3', 'h-4'] as const;

/** The level in 3 steps rising like a stair; the words beside them say it (decorative). */
function Steps({ step }: { step: number }) {
  return (
    <span aria-hidden="true" className="flex items-end gap-1">
      {STEP_HEIGHTS.map((height, index) => (
        <span
          key={height}
          data-step-reached={index < step ? 'true' : undefined}
          className={cx('block w-icon-sm rounded-sm border-thin', height, index < step ? 'border-forest bg-forest' : 'border-line-strong')}
        />
      ))}
    </span>
  );
}

function SkillItem({ row }: { row: SkillRowView }) {
  return (
    <li data-skill={row.id} className={cx('flex flex-col gap-3 py-4 first:pt-0 last:pb-0', dividedItem)}>
      <div className="flex flex-wrap items-center gap-3">
        <span aria-hidden="true" className="flex size-tap-target shrink-0 items-center justify-center rounded-pill bg-surface-sunken text-ink">
          <Icon name={skillIconName(row.icon)} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="text-body-lg font-bold text-ink">{row.name}</h3>
          <p className="flex items-center gap-2 text-label text-ink">
            <Steps step={row.step} />
            <span aria-hidden="true">{row.level}</span>
            <span className="sr-only">{row.stepsLabel}</span>
          </p>
        </div>
        <p className="text-label text-ink-muted">{row.week}</p>
      </div>
      {row.trail.length > 0 ? (
        <div className="flex flex-col gap-1">
          <ol aria-label={row.trailSummary} className="flex flex-wrap items-center gap-2 self-start rounded-pill bg-surface-sunken p-2">
            {row.trail.map((footprint) => (
              <li key={footprint.id} className="flex">
                <Footprint result={footprint.result} half={footprint.weight < 1} />
                <span className="sr-only">{footprint.label}</span>
              </li>
            ))}
          </ol>
          <p aria-hidden="true" className="text-label text-ink-muted">
            {row.trailSummary}
          </p>
        </div>
      ) : (
        <p className="text-label text-ink-muted">{text.noFootprints}</p>
      )}
      {row.goal ? <p className="text-body text-ink">{row.goal}</p> : null}
      <p className="text-body text-ink-muted">{row.next}</p>
    </li>
  );
}

export interface SkillProgressListProps {
  childName: string;
  skills: SkillProgressEntry[];
}

/** The child's active skills for the guardians (B5-2): level, trail and how far to the next level. */
export function SkillProgressList({ childName, skills }: SkillProgressListProps) {
  if (skills.length === 0) {
    return <EmptyState icon="footprint" headingLevel={3} title={text.empty} description={text.emptyDescription(childName)} />;
  }
  return (
    <ul className={cx(cardSurface, 'flex flex-col')}>
      {skills.map((entry) => (
        <SkillItem key={entry.skillId} row={skillRow(entry)} />
      ))}
    </ul>
  );
}
