'use client';

import { groupConfirmationsByChild, type BatchApprovalSummary, type ChildMember, type ConfirmationItem } from '@hackathon/core';
import { useEffect, useId, useMemo, useRef, useState, type FocusEvent } from 'react';
import { PageTitle } from '@/components/page-title';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Avatar } from '@/components/ui/avatar';
import { Button, ButtonLink } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Heading } from '@/components/ui/heading';
import { LoadingState } from '@/components/ui/loading-state';
import { useToast } from '@/components/ui/toast';
import { ConfirmationRow, confirmButtonId } from '@/features/confirmations/components/confirmation-row';
import { RevisionDialog } from '@/features/confirmations/components/revision-dialog';
import { useQueueExits } from '@/features/confirmations/hooks/use-queue-exits';
import { approvalResultMessage, queueExitMessage } from '@/features/confirmations/lib/confirmation-labels';
import { useMyContext } from '@/hooks/use-my-context';
import { errorMessage } from '@/lib/errors/error-message';
import { DASHBOARD_PATH } from '@/lib/paths';
import {
  asRepositoryError,
  useApproveConfirmationMutation,
  useApproveConfirmationsMutation,
  useListAwaitingConfirmationQuery,
  useListMembersQuery,
} from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.confirmations;
const TITLE_ID = 'confirmations-title';
const SELECT_ALL_ID = 'confirmations-select-all';

const isChild = (member: { kind: string }): member is ChildMember => member.kind === 'child';

export interface ConfirmationsScreenProps {
  /** Now, for "hoje" and "ontem"; the stories fix it. */
  now?: Date;
}

/** The next item's "Confirmar" after the ones that leave (in the page's order), else the previous one, else the title. */
function focusAfterLeaving(items: readonly ConfirmationItem[], leaving: readonly string[]): string {
  const index = items.findIndex((item) => leaving.includes(item.id));
  const left = items.filter((item) => !leaving.includes(item.id));
  const target = left[Math.min(Math.max(index, 0), left.length - 1)];
  return target ? confirmButtonId(target.id) : TITLE_ID;
}

/**
 * /confirmations (B4-1): what the children completed and waits for a guardian, by child. Each item is
 * confirmed with one click, or selected to confirm many at once; "Pedir revisão" sends it back with a
 * note. The result goes to a Toast (its region is live); an error of the whole call stays on the page.
 * B4-2: the queue is live (the family's channel). An item that leaves because of someone else (another
 * guardian, another tab, the 24h approval) is said in the Toast with the reason, and if the focus was
 * on it, it moves to the next item.
 */
export function ConfirmationsScreen({ now }: ConfirmationsScreenProps) {
  const context = useMyContext();
  const members = useListMembersQuery();
  const queue = useListAwaitingConfirmationQuery();
  const [approveOne] = useApproveConfirmationMutation();
  const [approveMany, { isLoading: approvingMany }] = useApproveConfirmationsMutation();
  const toast = useToast();
  const selectionId = useId();

  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [revising, setRevising] = useState<ConfirmationItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // Where the focus goes after an action, by element id. Moved after a render that follows the
  // action (each action ends with a state change): the buttons were disabled while it ran, and a
  // disabled button takes no focus. It runs after the dialog's own return of focus, so it wins over
  // it when a revision was sent.
  const focusTarget = useRef<string | null>(null);
  useEffect(() => {
    if (focusTarget.current === null) return;
    const element = document.getElementById(focusTarget.current);
    if (!element || (element instanceof HTMLButtonElement && element.disabled)) return;
    element.focus();
    focusTarget.current = null;
  });

  const setSelected = (ids: string[], on: boolean) =>
    setChosen((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  // The queue in the page's order (by child, oldest first), for the live exits and the focus.
  const children = useMemo(() => (members.data ?? []).filter(isChild), [members.data]);
  const items = useMemo(
    () => (queue.data ? groupConfirmationsByChild(queue.data, children).flatMap((group) => group.items) : null),
    [queue.data, children],
  );
  const childName = (childId: string) => children.find((child) => child.id === childId)?.displayName ?? '';
  // The item the focus is in (its row), to know whether a live exit took the focus with it.
  const focusedItem = useRef<string | null>(null);
  const trackFocus = (event: FocusEvent<HTMLElement>) => {
    focusedItem.current = event.target.closest<HTMLElement>('[data-occurrence-id]')?.dataset.occurrenceId ?? null;
  };
  const exits = useQueueExits(items, {
    myProfileId: context.data?.profile.id ?? null,
    onLeave: (left, before) => {
      const ids = left.map((item) => item.id);
      setSelected(ids, false);
      const active = document.activeElement;
      const focusLost = !active || active === document.body;
      if (focusedItem.current && ids.includes(focusedItem.current) && focusLost) {
        focusedItem.current = null;
        document.getElementById(focusAfterLeaving(before, ids))?.focus();
      }
    },
    onExplained: (explained) => {
      const guardianName = (id: string) => members.data?.find((member) => member.id === id)?.displayName ?? null;
      toast.show({ variant: 'info', message: queueExitMessage(explained, { childName, guardianName }) });
    },
  });

  if (context.isLoading || members.isLoading || queue.isLoading) {
    return (
      <>
        <PageTitle id={TITLE_ID}>{text.title}</PageTitle>
        <LoadingState label={text.loading} lines={4} />
      </>
    );
  }
  if (context.isError || !context.data || members.isError || !members.data || queue.isError || !queue.data) {
    return (
      <>
        <PageTitle id={TITLE_ID}>{text.title}</PageTitle>
        <ErrorState
          title={text.loadError}
          description={messages.errors.infrastructure}
          onRetry={() => {
            void context.refetch();
            void members.refetch();
            void queue.refetch();
          }}
        />
      </>
    );
  }

  const timeZone = context.data.family.timezone;
  const groups = groupConfirmationsByChild(queue.data, children);
  const shown = items ?? [];
  // Only what is still in the queue counts as selected.
  const selected = shown.filter((item) => chosen.has(item.id)).map((item) => item.id);
  const busy = approvingMany || confirmingId !== null;

  const report = (summary: BatchApprovalSummary, title?: string) => {
    toast.show({ variant: summary.approved.length > 0 ? 'success' : 'info', message: approvalResultMessage(summary, timeZone, title) });
  };

  const confirmOne = async (item: ConfirmationItem) => {
    setActionError(null);
    setConfirmingId(item.id);
    exits.markHandled([item.id]);
    try {
      const summary = await approveOne(item.id).unwrap();
      setSelected([item.id], false);
      focusTarget.current = focusAfterLeaving(shown, [item.id]);
      report(summary, item.task.title);
    } catch (error) {
      exits.forget([item.id]);
      setActionError(errorMessage(asRepositoryError(error), { timeZone }));
    } finally {
      setConfirmingId(null);
    }
  };

  const confirmSelected = async () => {
    if (selected.length === 0 || busy) return;
    setActionError(null);
    exits.markHandled(selected);
    try {
      const summary = await approveMany(selected).unwrap();
      setSelected(selected, false);
      // The selection is done: back to "Selecionar todas" while something is left, else the title.
      focusTarget.current = shown.length > selected.length ? SELECT_ALL_ID : TITLE_ID;
      report(summary);
    } catch (error) {
      exits.forget(selected);
      setActionError(errorMessage(asRepositoryError(error), { timeZone }));
    }
  };

  const allSelected = shown.length > 0 && selected.length === shown.length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <PageTitle id={TITLE_ID}>{text.title}</PageTitle>
        <p className="text-body text-ink-muted">{text.intro}</p>
      </div>
      {actionError ? (
        <AlertBanner tone="error" title={text.actionErrorTitle} onDismiss={() => setActionError(null)}>
          {actionError}
        </AlertBanner>
      ) : null}
      {shown.length === 0 ? (
        <EmptyState
          icon="stamp"
          title={text.emptyTitle}
          description={text.emptyDescription}
          action={
            <ButtonLink href={DASHBOARD_PATH} variant="secondary">
              {text.backToDashboard}
            </ButtonLink>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Checkbox
              id={SELECT_ALL_ID}
              label={text.selectAll}
              checked={allSelected}
              indeterminate={selected.length > 0 && !allSelected}
              disabled={busy}
              onChange={(event) => setSelected(shown.map((item) => item.id), event.target.checked)}
            />
            <div className="flex flex-wrap items-center gap-3">
              {/* Said again when it changes; the button keeps its name. */}
              <p id={selectionId} className="text-label text-ink-muted" aria-live="polite">
                {text.selectedCount(selected.length)}
              </p>
              <Button
                aria-describedby={selectionId}
                disabled={selected.length === 0 || (busy && !approvingMany)}
                loading={approvingMany}
                loadingText={text.confirmSending}
                onClick={() => void confirmSelected()}
              >
                {text.confirmSelected}
              </Button>
            </div>
          </div>
          {groups.map(({ child, items: childItems }) => (
            <section key={child.id} aria-labelledby={`group-${child.id}`} className="flex flex-col gap-3" onFocus={trackFocus}>
              <Heading level={2} id={`group-${child.id}`} className="flex items-center gap-2 font-display text-title-md text-ink">
                <Avatar name={child.displayName} color={child.avatarColor} size="sm" decorative />
                {child.displayName}
                <span className="text-label font-normal text-ink-muted">· {text.childCount(childItems.length)}</span>
              </Heading>
              <ul className="flex flex-col gap-3">
                {childItems.map((item) => (
                  <ConfirmationRow
                    key={item.id}
                    item={item}
                    timeZone={timeZone}
                    now={now}
                    selected={chosen.has(item.id)}
                    onSelectedChange={(on) => setSelected([item.id], on)}
                    confirming={confirmingId === item.id}
                    busy={busy}
                    onConfirm={() => void confirmOne(item)}
                    onRequestRevision={() => setRevising(item)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
      <RevisionDialog
        item={revising}
        childName={revising ? childName(revising.childId) : ''}
        timeZone={timeZone}
        onClose={() => setRevising(null)}
        onSent={(item) => {
          // Canceling returns the focus to the item's "Pedir revisão" (the dialog does it); after
          // sending, the item is leaving, so the focus goes to the next one, as after a confirmation.
          exits.markHandled([item.id]);
          focusTarget.current = focusAfterLeaving(shown, [item.id]);
          setSelected([item.id], false);
          toast.show({ variant: 'success', message: text.revision.sent(item.task.title, childName(item.childId)) });
          setRevising(null);
        }}
      />
    </div>
  );
}
