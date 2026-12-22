'use client';

import type { ChildMember, LocalDate } from '@hackathon/core';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChildIcon } from '@/components/icons';
import { PageTitle } from '@/components/page-title';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { Tabs } from '@/components/ui/tabs';
import { WeekBoard } from '@/features/dashboard/components/week-board';
import { dashboardQuery, readDashboardParams } from '@/features/dashboard/lib/dashboard-params';
import { familyWeek } from '@/features/dashboard/lib/family-week';
import { useMyContext } from '@/hooks/use-my-context';
import { DASHBOARD_PATH, NEW_CHILD_PATH } from '@/lib/paths';
import { useListMembersQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.dashboard;
const ALL = 'all';

const isChild = (member: { kind: string }): member is ChildMember => member.kind === 'child';

/** /dashboard: the greeting and the family's week, by child, with the child and the week in the URL. */
export function DashboardScreen() {
  const router = useRouter();
  const params = readDashboardParams(useSearchParams());
  const context = useMyContext();
  const members = useListMembersQuery();

  if (context.isLoading || members.isLoading) return <LoadingState label={text.loading} lines={6} />;
  if (context.isError || !context.data || members.isError || !members.data) {
    return (
      <ErrorState
        title={text.loadError}
        description={messages.errors.infrastructure}
        headingLevel={1}
        onRetry={() => {
          void context.refetch();
          void members.refetch();
        }}
      />
    );
  }

  const children = members.data.filter(isChild);
  // A child of another family, or removed: the "Todos" tab.
  const childId = children.some((child) => child.id === params.childId) ? params.childId : null;
  const timeZone = context.data.family.timezone;
  const current = familyWeek(timeZone);
  const start = params.week ?? current.start;

  const go = (next: { childId: string | null; week: LocalDate | null }) =>
    router.push(`${DASHBOARD_PATH}${dashboardQuery(next)}`, { scroll: false });
  // The current week stays out of the URL, so "/dashboard" is always today's week.
  const changeWeek = (week: LocalDate | null) => go({ childId, week: week === current.start ? null : week });

  let content;
  if (children.length === 0) {
    // The same empty state as /tasks.
    content = (
      <EmptyState
        icon={<ChildIcon />}
        title={messages.tasks.noChildrenTitle}
        description={messages.tasks.noChildrenDescription}
        action={<ButtonLink href={NEW_CHILD_PATH}>{messages.tasks.addChild}</ButtonLink>}
      />
    );
  } else {
    const board = (shown: ChildMember[]) => (
      <WeekBoard shownChildren={shown} start={start} current={current} timeZone={timeZone} onWeekChange={changeWeek} />
    );
    content = (
      <Tabs
        label={text.childTabs}
        value={childId ?? ALL}
        onValueChange={(id) => go({ childId: id === ALL ? null : id, week: params.week })}
        items={[
          { id: ALL, label: text.allChildren, panel: childId === null ? board(children) : null },
          ...children.map((child) => ({
            id: child.id,
            label: (
              <span className="flex items-center gap-2">
                <Avatar name={child.displayName} color={child.avatarColor} size="sm" decorative />
                {child.displayName}
              </span>
            ),
            panel: childId === child.id ? board([child]) : null,
          })),
        ]}
      />
    );
  }

  return (
    <>
      <PageTitle>{text.greeting(context.data.profile.displayName)}</PageTitle>
      {content}
    </>
  );
}
