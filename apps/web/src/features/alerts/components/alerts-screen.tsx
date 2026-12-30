'use client';

import type { ChildMember, OpenHelpRequest, SystemNotice } from '@hackathon/core';
import { useEffect, useRef, useState } from 'react';
import { PageTitle } from '@/components/page-title';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Heading } from '@/components/ui/heading';
import { LoadingState } from '@/components/ui/loading-state';
import { useToast } from '@/components/ui/toast';
import { HelpRequestRow, attendButtonId } from '@/features/alerts/components/help-request-row';
import { NoticeRow, markReadButtonId, releaseButtonId } from '@/features/alerts/components/notice-row';
import { noticeLine } from '@/features/alerts/lib/alert-labels';
import { useMyContext } from '@/hooks/use-my-context';
import { errorMessage } from '@/lib/errors/error-message';
import {
  asRepositoryError,
  useAcceptConfirmationReleaseMutation,
  useAttendHelpRequestMutation,
  useDeclineConfirmationReleaseMutation,
  useListMembersQuery,
  useListOpenHelpRequestsQuery,
  useListSystemNoticesQuery,
  useMarkNoticesReadMutation,
} from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.alerts;
const TITLE_ID = 'alerts-title';
const HELP_TITLE_ID = 'alerts-help-title';
const SYSTEM_TITLE_ID = 'alerts-system-title';
const MARK_ALL_ID = 'alerts-mark-all';

const isChild = (member: { kind: string }): member is ChildMember => member.kind === 'child';

/** A release suggestion nobody answered yet, with its task (B5-1). */
const isWaitingSuggestion = (notice: SystemNotice) =>
  notice.kind === 'confirmation_release_suggested' && notice.pending && notice.task !== null;

/** The next item's button after the one that leaves (in order), else the previous one, else the fallback. */
function nextOf<T extends { id: string }>(items: readonly T[], leaving: string, idOf: (item: T) => string, fallback: string) {
  const index = items.findIndex((item) => item.id === leaving);
  const rest = items.filter((item) => item.id !== leaving);
  const target = rest[Math.min(Math.max(index, 0), rest.length - 1)];
  return target ? idOf(target) : fallback;
}

export interface AlertsScreenProps {
  /** Now, for "há 12 minutos"; the stories fix it. */
  now?: Date;
}

/**
 * /alerts (B4-2): the children's open help requests ("Marcar como atendido": the child's phone shows
 * "A ajuda chegou!") and what the system did by itself (24h approvals, the end of the day, routine
 * changes, a phone disconnected; since B5-1 the levels, the badges and the confidence suggestions,
 * answered here), newest first, read or not read by this guardian. Live through the
 * family's channel (the shell). Results go to the Toast; errors stay on the page.
 */
export function AlertsScreen({ now }: AlertsScreenProps) {
  const members = useListMembersQuery();
  // The new time of a guardian's postpone is said in the family's time zone.
  const timeZone = useMyContext().data?.family.timezone;
  const help = useListOpenHelpRequestsQuery();
  const notices = useListSystemNoticesQuery();
  const [attend] = useAttendHelpRequestMutation();
  const [markRead] = useMarkNoticesReadMutation();
  const [acceptRelease] = useAcceptConfirmationReleaseMutation();
  const [declineRelease] = useDeclineConfirmationReleaseMutation();
  const toast = useToast();

  const [attendingId, setAttendingId] = useState<string | null>(null);
  const [markingIds, setMarkingIds] = useState<readonly string[]>([]);
  const [answering, setAnswering] = useState<{ noticeId: string; answer: 'release' | 'keep' } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // Where the focus goes after an action, by element id: moved after the render that follows it
  // (the buttons were disabled while it ran, and a disabled button takes no focus).
  const focusTarget = useRef<string | null>(null);
  useEffect(() => {
    if (focusTarget.current === null) return;
    const element = document.getElementById(focusTarget.current);
    if (!element || (element instanceof HTMLButtonElement && element.disabled)) return;
    element.focus();
    focusTarget.current = null;
  });

  const loading = members.isLoading || help.isLoading || notices.isLoading;
  const failed = members.isError || help.isError || notices.isError || !members.data || !help.data || !notices.data;
  if (loading || failed) {
    return (
      <>
        <PageTitle id={TITLE_ID}>{text.title}</PageTitle>
        {loading ? (
          <LoadingState label={text.loading} lines={4} />
        ) : (
          <ErrorState
            title={text.loadError}
            description={messages.errors.infrastructure}
            onRetry={() => {
              void members.refetch();
              void help.refetch();
              void notices.refetch();
            }}
          />
        )}
      </>
    );
  }

  const children = members.data.filter(isChild);
  const childOf = (childId: string) => children.find((child) => child.id === childId);
  const childName = (childId: string) => childOf(childId)?.displayName ?? null;
  const helpList: OpenHelpRequest[] = help.data;
  const noticeList: SystemNotice[] = notices.data;
  const unread = noticeList.filter((notice) => !notice.read);
  const busy = attendingId !== null || markingIds.length > 0 || answering !== null;
  // The release suggestions that still wait (B5-1): their answers, in the list's order.
  const waiting = noticeList.filter(isWaitingSuggestion);

  const attendOne = async (request: OpenHelpRequest) => {
    setActionError(null);
    setAttendingId(request.id);
    const name = childName(request.childId) ?? text.system.someone;
    try {
      await attend(request.id).unwrap();
      focusTarget.current = nextOf(helpList, request.id, (item) => attendButtonId(item.id), HELP_TITLE_ID);
      toast.show({ variant: 'success', message: text.help.attended(name) });
    } catch (error) {
      setActionError(errorMessage(asRepositoryError(error)));
    } finally {
      setAttendingId(null);
    }
  };

  const mark = async (ids: string[], afterwards: string) => {
    if (ids.length === 0 || busy) return;
    setActionError(null);
    setMarkingIds(ids);
    try {
      await markRead(ids).unwrap();
      focusTarget.current = afterwards;
      if (ids.length > 1) toast.show({ variant: 'success', message: text.system.markedAll });
    } catch (error) {
      setActionError(errorMessage(asRepositoryError(error)));
    } finally {
      setMarkingIds([]);
    }
  };

  // "Liberar a conferência" / "Manter a conferência": the answer reads the notice too. The focus
  // goes to the next suggestion that waits, else to the section's title.
  const answer = async (notice: SystemNotice, choice: 'release' | 'keep') => {
    const taskId = notice.task?.id;
    if (!taskId || busy) return;
    setActionError(null);
    setAnswering({ noticeId: notice.id, answer: choice });
    const title = notice.task?.title ?? text.system.someTask;
    try {
      await (choice === 'release' ? acceptRelease(taskId) : declineRelease(taskId)).unwrap();
      focusTarget.current = nextOf(waiting, notice.id, (item) => releaseButtonId(item.id), SYSTEM_TITLE_ID);
      toast.show({ variant: 'success', message: choice === 'release' ? text.system.suggestion.released(title) : text.system.suggestion.kept(title) });
    } catch (error) {
      setActionError(errorMessage(asRepositoryError(error)));
    } finally {
      setAnswering(null);
    }
  };

  const nothing = helpList.length === 0 && noticeList.length === 0;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <PageTitle id={TITLE_ID}>{text.title}</PageTitle>
        <p className="text-body text-ink-muted">{text.intro}</p>
      </div>
      {actionError ? (
        <AlertBanner tone="error" title={text.actionErrorTitle} onDismiss={() => setActionError(null)}>
          {actionError}
        </AlertBanner>
      ) : null}
      {nothing ? (
        <EmptyState icon="bell" title={text.emptyTitle} description={text.emptyDescription} />
      ) : (
        <>
          <section aria-labelledby={HELP_TITLE_ID} className="flex flex-col gap-3">
            <Heading level={2} id={HELP_TITLE_ID} tabIndex={-1} className="font-display text-title-md text-ink outline-none">
              {text.help.title}
            </Heading>
            {helpList.length === 0 ? (
              <p className="text-body text-ink-muted">{text.help.empty}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {helpList.map((request) => {
                  const child = childOf(request.childId);
                  return (
                    <HelpRequestRow
                      key={request.id}
                      help={request}
                      child={{ name: child?.displayName ?? text.system.someone, color: child?.avatarColor ?? 'teal' }}
                      now={now}
                      attending={attendingId === request.id}
                      busy={busy}
                      onAttend={() => void attendOne(request)}
                    />
                  );
                })}
              </ul>
            )}
          </section>
          <section aria-labelledby={SYSTEM_TITLE_ID} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Heading level={2} id={SYSTEM_TITLE_ID} tabIndex={-1} className="font-display text-title-md text-ink outline-none">
                {text.system.title}
              </Heading>
              {unread.length > 0 ? (
                <Button
                  id={MARK_ALL_ID}
                  variant="secondary"
                  loading={markingIds.length > 1}
                  loadingText={text.system.marking}
                  disabled={busy && markingIds.length <= 1}
                  onClick={() => void mark(unread.map((notice) => notice.id), SYSTEM_TITLE_ID)}
                >
                  {text.system.markAllRead}
                </Button>
              ) : null}
            </div>
            {noticeList.length === 0 ? (
              <p className="text-body text-ink-muted">{text.system.empty}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {noticeList.map((notice) => (
                  <NoticeRow
                    key={notice.id}
                    notice={notice}
                    line={noticeLine(notice, childName, timeZone)}
                    now={now}
                    marking={markingIds.length === 1 && markingIds[0] === notice.id}
                    busy={busy}
                    onMarkRead={() =>
                      void mark([notice.id], nextOf(unread, notice.id, (item) => markReadButtonId(item.id), SYSTEM_TITLE_ID))
                    }
                    suggestion={
                      isWaitingSuggestion(notice)
                        ? {
                            target: text.system.suggestion.target(
                              notice.task?.title ?? text.system.someTask,
                              (notice.childId && childName(notice.childId)) || text.system.someone,
                            ),
                            answering: answering?.noticeId === notice.id ? answering.answer : null,
                            onRelease: () => void answer(notice, 'release'),
                            onKeep: () => void answer(notice, 'keep'),
                          }
                        : undefined
                    }
                  />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
