'use client';

import type { ChildMember } from '@hackathon/core';
import { ErrorState } from '@/components/ui/error-state';
import { Heading } from '@/components/ui/heading';
import { LoadingState } from '@/components/ui/loading-state';
import { CrystalStatement } from '@/features/crystals/components/crystal-statement';
import { useGetCrystalStatementInfiniteQuery, useGetCrystalSummaryQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.children.crystals;
const TITLE_ID = 'child-crystals-title';

export interface CrystalsSectionProps {
  child: ChildMember;
  timeZone: string;
}

/**
 * "Cristais" in the child's profile (B4-7). Live: the family's channel listens to the ledger and
 * the occurrences, so a new entry or a task waiting for confirmation reads it again.
 */
export function CrystalsSection({ child, timeZone }: CrystalsSectionProps) {
  const summary = useGetCrystalSummaryQuery(child.id);
  const statement = useGetCrystalStatementInfiniteQuery(child.id);
  const firstName = child.displayName.split(' ')[0] ?? child.displayName;

  let content;
  if (summary.isLoading || statement.isLoading) {
    content = <LoadingState label={text.loading} lines={3} />;
  } else if (!summary.data || !statement.data) {
    content = (
      <ErrorState
        headingLevel={3}
        title={text.loadError}
        description={messages.errors.infrastructure}
        onRetry={() => {
          void summary.refetch();
          void statement.refetch();
        }}
      />
    );
  } else {
    content = (
      <CrystalStatement
        childName={firstName}
        timeZone={timeZone}
        summary={summary.data}
        entries={statement.data.pages.flatMap((page) => page.entries)}
        hasMore={statement.hasNextPage}
        loadingMore={statement.isFetchingNextPage}
        onMore={() => void statement.fetchNextPage()}
      />
    );
  }

  return (
    <section aria-labelledby={TITLE_ID} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Heading id={TITLE_ID} level={2} className="font-display text-title-md">
          {text.title}
        </Heading>
        <p className="text-caption text-ink-muted">{text.description}</p>
      </div>
      {content}
    </section>
  );
}
