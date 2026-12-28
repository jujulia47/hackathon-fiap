'use client';

import {
  addDays,
  compareLocalDates,
  correctionMinutesLeft,
  countableOccurrences,
  firstName,
  POSTPONABLE_STATUSES,
  weekDays,
  weekSummary,
  WEEK_SUMMARY_GROUPS,
  type ChildMember,
  type ChoiceDay,
  type ChoiceGroup,
  type LocalDate,
  type OccurrenceListItem,
  type PlannableTask,
  type WeekDay,
  type WeekEntry,
  type WeekSummaryGroup,
} from '@hackathon/core';
import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { linkClass } from '@/components/interactive-styles';
import { Badge, CountBadge } from '@/components/ui/badge';
import { cardSurface } from '@/components/ui/card';
import { CategorySquare } from '@/components/ui/category-square';
import { dividedItem } from '@/components/ui/divider';
import { Button } from '@/components/ui/button';
import { cx } from '@/components/ui/class-names';
import { ErrorState } from '@/components/ui/error-state';
import { Heading } from '@/components/ui/heading';
import { LoadingState } from '@/components/ui/loading-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/toast';
import { CorrectionDialog } from '@/features/correction/components/correction-dialog';
import { RescheduleDialog } from '@/features/reschedule/components/reschedule-dialog';
import { correctionResultText } from '@/features/correction/lib/correction-labels';
import { useNow } from '@/hooks/use-now';
import type { FamilyWeek } from '@/features/dashboard/lib/family-week';
import { dayTitle, weekRangeLabel } from '@/features/dashboard/lib/week-labels';
import { groupDayEntries, weekEntryKey, type BoardItem } from '@/features/dashboard/lib/week-groups';
import { timeIn } from '@/lib/dates/today-in';
import { CONFIRMATIONS_PATH } from '@/lib/paths';
import {
  useListAwaitingConfirmationQuery,
  useListChoiceDaysQuery,
  useListChoiceGroupsQuery,
  useListOccurrencesQuery,
  useListTasksQuery,
} from '@/lib/store';
import { taskIconName } from '@/lib/task-icon';
import { messages } from '@/messages/pt-BR';

const text = messages.dashboard;
const correctionText = messages.correction;
const rescheduleText = messages.reschedule;

/** The id of an entry of the week, so the focus can come back to it after a correction. */
const entryId = (occurrenceId: string) => `week-entry-${occurrenceId}`;
const NO_OCCURRENCES: OccurrenceListItem[] = [];
const NO_TASKS: PlannableTask[] = [];
const NO_GROUPS: ChoiceGroup[] = [];
const NO_CHOICE_DAYS: ChoiceDay[] = [];
const groupText = messages.choiceGroups;

/** Same icons and colors as the status badges of each group. */
const SUMMARY_ICONS: Record<WeekSummaryGroup, { icon: IconName; color: string }> = {
  done: { icon: 'check', color: 'text-forest' },
  awaitingConfirmation: { icon: 'clock', color: 'text-gold-ink' },
  pending: { icon: 'clock', color: 'text-ink' },
  notDone: { icon: 'minus', color: 'text-ink-muted' },
};

export interface WeekBoardProps {
  /** The children shown: one (a child's tab) or all of them. */
  shownChildren: ChildMember[];
  /** The Monday of the week shown. */
  start: LocalDate;
  /** The family's current week and today. */
  current: FamilyWeek;
  timeZone: string;
  /** Null: back to the current week. */
  onWeekChange: (start: LocalDate | null) => void;
}

/**
 * One week of the family: the navigation, the summary and the seven days. Past days and today come
 * from the recorded occurrences; future days are planned from the active tasks (ADR-005).
 *
 * Each query reads currentData, the answer for the arguments asked now: while the new week (or
 * child) loads, the screen shows the loading state, never the previous week's data, and a late
 * answer for an older week fills only its own cache entry.
 */
export function WeekBoard({ shownChildren, start, current, timeZone, onWeekChange }: WeekBoardProps) {
  const { today } = current;
  const end = addDays(start, 6);
  const hasRecordedDays = compareLocalDates(start, today) <= 0;
  const hasFutureDays = compareLocalDates(end, today) > 0;
  const onlyChild = shownChildren.length === 1 ? shownChildren[0] : undefined;

  const occurrences = useListOccurrencesQuery(
    { childIds: shownChildren.map((child) => child.id), from: start, to: hasFutureDays ? today : end },
    { skip: !hasRecordedDays },
  );
  const tasks = useListTasksQuery({ ...(onlyChild ? { childId: onlyChild.id } : {}), statuses: ['active'] }, { skip: !hasFutureDays });
  // Choice groups (B4-4): each one an item of its day. Without them (a failed read) the tasks show one by one.
  const groups = useListChoiceGroupsQuery({ ...(onlyChild ? { childId: onlyChild.id } : {}), statuses: ['active'] });
  const choiceDays = useListChoiceDaysQuery(
    { childIds: shownChildren.map((child) => child.id), from: start, to: hasFutureDays ? today : end },
    { skip: !hasRecordedDays },
  );
  const groupList = groups.isError ? NO_GROUPS : groups.currentData;
  const dayList = !hasRecordedDays || choiceDays.isError ? NO_CHOICE_DAYS : choiceDays.currentData;
  const recorded = hasRecordedDays ? occurrences.currentData : NO_OCCURRENCES;
  const plan = hasFutureDays ? tasks.currentData : NO_TASKS;
  const failed = (hasRecordedDays && occurrences.isError) || (hasFutureDays && tasks.isError);

  const range = weekRangeLabel(start, Number(today.slice(0, 4)));

  // Correcting an approval (B4-3): "Corrigir" on done entries while the window is open.
  const now = useNow();
  const toast = useToast();
  const [correcting, setCorrecting] = useState<OccurrenceListItem | null>(null);
  // "Mudar horário de hoje" (B4-5).
  const [rescheduling, setRescheduling] = useState<OccurrenceListItem | null>(null);
  // After a correction the button goes (the entry is in review): the focus goes to the entry.
  const focusEntry = useRef<string | null>(null);
  const correctionFinalFocus = () => {
    const id = focusEntry.current;
    focusEntry.current = null;
    return id ? document.getElementById(id) : null;
  };
  // In a sentence, the child is called by the first name ("Os 10 cristais saem do saldo de Luísa").
  const childNameOf = (childId: string) => firstName(shownChildren.find((child) => child.id === childId)?.displayName ?? '');

  let content;
  if (failed) {
    content = (
      <ErrorState
        title={text.weekLoadError}
        description={messages.errors.infrastructure}
        onRetry={() => {
          if (occurrences.isError) void occurrences.refetch();
          if (tasks.isError) void tasks.refetch();
        }}
      />
    );
  } else if (!recorded || !plan || !groupList || !dayList) {
    content = <LoadingState label={text.weekLoading} lines={6} />;
  } else {
    const days = weekDays({ start, today, occurrences: recorded, tasks: plan });
    const names = new Map(shownChildren.map((child) => [child.id, child.displayName]));
    content = (
      <>
        <SummaryPanel recorded={countableOccurrences(recorded, dayList)} />
        <ol aria-label={text.daysTitle} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {days.map((day) => (
            <li key={day.date} className="flex">
              <DayCard
                day={day}
                timeZone={timeZone}
                childName={onlyChild ? null : (childId) => names.get(childId) ?? ''}
                now={now}
                onCorrect={setCorrecting}
                today={today}
                onReschedule={setRescheduling}
                items={groupDayEntries(day.entries, { date: day.date, groups: groupList, tasks: plan, choiceDays: dayList })}
              />
            </li>
          ))}
        </ol>
      </>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Heading level={2} className="font-display text-title-md text-ink">
          {range}
        </Heading>
        <nav aria-label={text.weekNavigation} className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" icon={<Icon name="back" className="size-icon-sm" />} onClick={() => onWeekChange(addDays(start, -7))}>
            {text.previousWeek}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onWeekChange(null)}>
            {text.thisWeek}
          </Button>
          <Button variant="secondary" size="sm" icon={<Icon name="forward" className="size-icon-sm" />} onClick={() => onWeekChange(addDays(start, 7))}>
            {text.nextWeek}
          </Button>
        </nav>
      </div>
      {/* The buttons keep the focus: the new week is announced here. */}
      <p className="sr-only" aria-live="polite">
        {range}
      </p>
      {content}
      <CorrectionDialog
        occurrence={correcting}
        childName={correcting ? childNameOf(correcting.childId) : ''}
        timeZone={timeZone}
        onClose={() => setCorrecting(null)}
        finalFocus={correctionFinalFocus}
        onDone={(occurrence, result) => {
          focusEntry.current = entryId(occurrence.id);
          toast.show({
            variant: result.kind === 'corrected' ? 'success' : 'info',
            message: correctionResultText(result, occurrence.task.title, childNameOf(occurrence.childId), timeZone),
          });
          setCorrecting(null);
        }}
      />
      <RescheduleDialog
        occurrence={rescheduling}
        childName={rescheduling ? childNameOf(rescheduling.childId) : ''}
        timeZone={timeZone}
        onClose={() => setRescheduling(null)}
        onDone={(occurrence, newTime) => {
          toast.show({
            variant: 'success',
            message: rescheduleText.done(occurrence.task.title, childNameOf(occurrence.childId), timeIn(newTime, timeZone)),
          });
          setRescheduling(null);
        }}
      />
    </div>
  );
}

function SummaryPanel({ recorded }: { recorded: readonly OccurrenceListItem[] }) {
  const titleId = useId();
  const summary = weekSummary(recorded);
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <Heading level={3} id={titleId} className="text-label text-ink">
        {text.summaryTitle}
      </Heading>
      {/* A label with every number (dt), and the number (dd): never a number alone. */}
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {WEEK_SUMMARY_GROUPS.map((group) => {
          const { icon, color } = SUMMARY_ICONS[group];
          return (
            <div key={group} className={cx('flex flex-col gap-1', cardSurface)}>
              <dt className="flex items-center gap-2 text-label text-ink">
                <Icon name={icon} className={cx('size-icon-md shrink-0', color)} />
                {text.summary[group]}
              </dt>
              <dd className="font-display text-title-lg text-ink">{summary[group]}</dd>
              {group === 'awaitingConfirmation' ? (
                <dd>
                  <ConfirmationsLink />
                </dd>
              ) : null}
            </div>
          );
        })}
      </dl>
      <p className="text-caption text-ink-muted">{text.summaryNote}</p>
    </section>
  );
}

/**
 * "Ver confirmações", with how many wait in the whole family (not only this week): a CountBadge for
 * the eye, and the number in words for screen readers. Without a number while it loads or fails.
 */
function ConfirmationsLink() {
  const queue = useListAwaitingConfirmationQuery();
  const count = queue.data?.length ?? 0;
  return (
    <Link href={CONFIRMATIONS_PATH} className={cx('gap-2 text-label', linkClass)}>
      {text.seeConfirmations}
      {count > 0 ? (
        <>
          <CountBadge count={count} />
          <span className="sr-only">, {text.awaitingCount(count)}</span>
        </>
      ) : null}
    </Link>
  );
}

interface DayCardProps {
  day: WeekDay<OccurrenceListItem>;
  timeZone: string;
  /** The child's name on each entry, in the "Todos" tab; null in a child's tab. */
  childName: ((childId: string) => string) | null;
  /** Now, for the correction window; null on the server (no "Corrigir" yet). */
  now: Date | null;
  onCorrect: (occurrence: OccurrenceListItem) => void;
  /** Today in the family's time zone: "Mudar horário de hoje" shows on today's entries only. */
  today: LocalDate;
  onReschedule: (occurrence: OccurrenceListItem) => void;
  /** The day's entries with the choice groups as one item each. */
  items: BoardItem[];
}

function DayCard({ day, items, ...row }: DayCardProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={cx('flex flex-1 flex-col gap-3', cardSurface)}>
      {/* "Hoje" is a word in the title, not only a color. */}
      <Heading level={3} id={titleId} className="text-label text-ink">
        {dayTitle(day.date)}
        {day.isToday ? (
          <>
            {' '}
            <Badge variant="help" icon="calendar" className="ml-1 align-middle">
              {text.today}
            </Badge>
          </>
        ) : null}
      </Heading>
      {day.entries.length === 0 ? (
        <p className="text-body text-ink-muted">{text.emptyDay}</p>
      ) : (
        // A line between entries, not a box around each one (never a box inside a box).
        <ul className="flex flex-col">
          {items.map((item) =>
            item.kind === 'entry' ? (
              <EntryRow key={item.key} entry={item.entry} {...row} />
            ) : (
              <GroupRow key={item.key} item={item} {...row} />
            ),
          )}
        </ul>
      )}
    </section>
  );
}

type RowProps = Omit<DayCardProps, 'day' | 'items'>;

/** "Grupo de escolha" (B4-4): its title and kind, where the choice or order stands, and its tasks. */
function GroupRow({ item, ...row }: { item: Extract<BoardItem, { kind: 'group' }> } & RowProps) {
  const titleId = useId();
  const state = {
    waiting: groupText.board.waiting,
    chosen: item.chosenTitle ? groupText.board.chose(item.chosenTitle) : groupText.board.waiting,
    missed: groupText.board.missed,
    ordered: groupText.board.orderByChild,
    guardians_order: groupText.board.orderByGuardians,
    planned: null,
  }[item.state];
  return (
    <li aria-labelledby={titleId} className={cx('flex flex-col gap-2 py-3 first:pt-0 last:pb-0', dividedItem)}>
      <div className="flex flex-col items-start gap-1">
        <p id={titleId} className="flex items-center gap-2 text-label text-ink">
          <Icon name="list" className="size-icon-md shrink-0 text-primary-ink" />
          {item.group.title}
        </p>
        <Badge variant="help" icon="sparkle">
          {groupText.kinds[item.group.kind].label}
        </Badge>
        {state ? <p className="text-caption text-ink-muted">{state}</p> : null}
      </div>
      <ul className="flex flex-col border-l-thick border-line pl-3">
        {item.entries.map((entry) => (
          <EntryRow key={weekEntryKey(entry)} entry={entry} {...row} inGroup />
        ))}
      </ul>
    </li>
  );
}

function EntryRow({
  entry,
  timeZone,
  childName,
  now,
  onCorrect,
  today,
  onReschedule,
  inGroup = false,
}: { entry: WeekEntry<OccurrenceListItem>; inGroup?: boolean } & RowProps) {
  const recorded = entry.kind === 'recorded' ? entry.occurrence : null;
  // Done and still inside the correction window (from the approval, or the completion).
  const minutesLeft = recorded && now ? correctionMinutesLeft(recorded, now) : null;
  const item = entry.kind === 'recorded' ? entry.occurrence : entry.planned;
  // Recorded: the time it was scheduled for, in the family's timezone. Planned: the task's time.
  const time = entry.kind === 'recorded' ? timeIn(entry.occurrence.scheduledAt, timeZone) : entry.planned.timeOfDay;
  // Today's, to do or paused: the guardians move it to another time of today (B4-5), no limit. A
  // task of a choice group follows the group's time (edited in the group), so it has no button.
  const movable = !inGroup && recorded && recorded.day === today && (POSTPONABLE_STATUSES as readonly string[]).includes(recorded.status);
  return (
    <li
      id={recorded ? entryId(recorded.id) : undefined}
      tabIndex={recorded ? -1 : undefined}
      className={cx('flex items-start gap-3 py-3 outline-none first:pt-0 last:pb-0', dividedItem)}
    >
      <CategorySquare category={item.task.category} icon={taskIconName(item.task)} />
      <div className="flex min-w-0 flex-col items-start gap-1">
        <p className="break-words text-body text-ink">
          <span className="tabular-nums text-ink-muted">{time}</span> {item.task.title}
        </p>
        {childName ? <p className="text-caption text-ink-muted">{childName(item.childId)}</p> : null}
        {recorded ? (
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={recorded.status} />
            {recorded.postponeCount > 0 ? (
              <Badge variant="neutral" icon="postpone">
                {rescheduleText.postponedTo(time)}
              </Badge>
            ) : null}
          </div>
        ) : (
          <Badge variant="neutral" icon="clock">
            {text.planned}
          </Badge>
        )}
        {recorded && minutesLeft !== null ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" icon={<Icon name="undo" className="size-icon-sm" />} onClick={() => onCorrect(recorded)}>
              {correctionText.correct}
              <span className="sr-only"> {item.task.title}</span>
            </Button>
            <span className="text-caption text-ink-muted">{correctionText.timeLeft(minutesLeft)}</span>
          </div>
        ) : null}
        {movable ? (
          <Button variant="secondary" size="sm" icon={<Icon name="postpone" className="size-icon-sm" />} onClick={() => onReschedule(recorded)}>
            {rescheduleText.action}
            <span className="sr-only"> {item.task.title}</span>
          </Button>
        ) : null}
      </div>
    </li>
  );
}
