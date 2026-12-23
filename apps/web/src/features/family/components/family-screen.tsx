'use client';

import { inviteStatus, type GuardianMember, type Invite } from '@hackathon/core';
import { useRef, useState } from 'react';
import { PageTitle } from '@/components/page-title';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cardSurface } from '@/components/ui/card';
import { cx } from '@/components/ui/class-names';
import { Dialog } from '@/components/ui/dialog';
import { dividedItem } from '@/components/ui/divider';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Heading } from '@/components/ui/heading';
import { LoadingState } from '@/components/ui/loading-state';
import { useToast } from '@/components/ui/toast';
import { InviteDialog } from '@/features/family/components/invite-dialog';
import { useMyContext } from '@/hooks/use-my-context';
import { useNow } from '@/features/family/hooks/use-now';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useCancelInviteMutation, useListInvitesQuery, useListMembersQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.family;
const HOUR = 3_600_000;
const INVITES_TITLE_ID = 'invites-title';

/** Whole hours left, rounded up: 47h59 still reads "48 horas". */
export const hoursLeft = (expiresAt: string, now: Date) => Math.max(1, Math.ceil((Date.parse(expiresAt) - now.getTime()) / HOUR));

/** /family: the guardians and the open invites, with the invite and cancel actions. */
export function FamilyScreen() {
  const context = useMyContext();
  const members = useListMembersQuery();
  const invites = useListInvitesQuery();
  const now = useNow();
  const [inviting, setInviting] = useState(false);

  const loading = context.isLoading || members.isLoading || invites.isLoading || now === null;
  const failed = context.isError || members.isError || invites.isError;

  let content;
  if (loading) {
    content = <LoadingState label={text.loading} lines={4} />;
  } else if (failed || !context.data || !members.data || !invites.data) {
    content = (
      <ErrorState
        title={text.loadError}
        description={messages.errors.infrastructure}
        onRetry={() => {
          void context.refetch();
          void members.refetch();
          void invites.refetch();
        }}
      />
    );
  } else {
    const guardians = members.data.filter((member): member is GuardianMember => member.kind === 'guardian');
    // Accepted invites show as guardians; canceled ones are gone.
    const open = invites.data.filter((invite) => {
      const status = inviteStatus(invite, now);
      return status === 'active' || status === 'expired';
    });
    content = (
      <>
        <section aria-labelledby="guardians-title" className="flex flex-col gap-4">
          <Heading id="guardians-title" level={2} className="font-display text-title-md">
            {text.guardiansTitle}
          </Heading>
          <ul className={cx(cardSurface, 'flex flex-col')}>
            {guardians.map((guardian) => (
              <li key={guardian.id} className={cx('flex items-center gap-3 py-3 first:pt-0 last:pb-0', dividedItem)}>
                <Avatar name={guardian.displayName} color={guardian.avatarColor} decorative />
                <span className="text-body">
                  {guardian.displayName}
                  {guardian.id === context.data?.profile.id ? <span className="text-ink-muted"> {text.you}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <InvitesSection invites={open} now={now} onInvite={() => setInviting(true)} />
      </>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>{text.title}</PageTitle>
        <Button onClick={() => setInviting(true)}>{text.invite}</Button>
      </div>
      {content}
      <InviteDialog open={inviting} onClose={() => setInviting(false)} />
    </>
  );
}

interface InvitesSectionProps {
  invites: Invite[];
  now: Date;
  onInvite: () => void;
}

function InvitesSection({ invites, now, onInvite }: InvitesSectionProps) {
  const toast = useToast();
  const [cancelInvite, { isLoading }] = useCancelInviteMutation();
  const [toCancel, setToCancel] = useState<Invite | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  // After a cancel, the invite (and the button that opened the confirmation) leaves the list.
  const canceledOne = useRef(false);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const confirmCancel = async () => {
    if (!toCancel || isLoading) return;
    try {
      await cancelInvite(toCancel.id).unwrap();
      canceledOne.current = true;
      setToCancel(null);
      toast.show({ variant: 'success', message: text.canceled });
    } catch (error) {
      setCancelError(errorMessage(asRepositoryError(error)));
    }
  };

  return (
    <section aria-labelledby={INVITES_TITLE_ID} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Heading ref={titleRef} id={INVITES_TITLE_ID} level={2} tabIndex={-1} className="font-display text-title-md outline-none">
          {text.invitesTitle}
        </Heading>
        <p className="text-caption text-ink-muted">{text.invitesDescription}</p>
      </div>
      {invites.length === 0 ? (
        <EmptyState
          icon="inbox"
          headingLevel={3}
          title={text.invitesEmptyTitle}
          description={text.invitesEmptyDescription}
          action={
            <Button variant="secondary" onClick={onInvite}>
              {text.invite}
            </Button>
          }
        />
      ) : (
        <ul className={cx(cardSurface, 'flex flex-col')}>
          {invites.map((invite) => {
            const active = inviteStatus(invite, now) === 'active';
            return (
              <li
                key={invite.id}
                className={cx('flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0', dividedItem)}
              >
                <div className="flex flex-1 flex-col gap-1">
                  <span className="text-body">{invite.invitedName}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {active ? (
                      <Badge variant="success" icon="check">
                        {text.inviteStatus.active}
                      </Badge>
                    ) : (
                      <Badge variant="neutral" icon="clock">
                        {text.inviteStatus.expired}
                      </Badge>
                    )}
                    {active ? (
                      <span className="text-caption text-ink-muted">{text.expiresIn(hoursLeft(invite.expiresAt, now))}</span>
                    ) : null}
                  </div>
                </div>
                {active ? (
                  <Button
                    variant="ghost"
                    aria-label={text.cancelInviteOf(invite.invitedName)}
                    onClick={() => {
                      setCancelError(null);
                      setToCancel(invite);
                    }}
                  >
                    {text.cancelInvite}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <Dialog
        variant="confirm"
        destructive
        open={toCancel !== null}
        onClose={() => setToCancel(null)}
        title={toCancel ? text.cancelTitle(toCancel.invitedName) : text.cancelInvite}
        description={text.cancelDescription}
        confirmLabel={text.cancelInvite}
        cancelLabel={text.keepInvite}
        confirmLoading={isLoading}
        onConfirm={() => void confirmCancel()}
        // Canceled: focus goes to the list's title. Kept: back to the invite's button.
        finalFocus={() => {
          const focusTitle = canceledOne.current;
          canceledOne.current = false;
          return focusTitle ? titleRef.current : null;
        }}
      >
        {cancelError ? (
          <AlertBanner tone="error">{cancelError}</AlertBanner>
        ) : null}
      </Dialog>
    </section>
  );
}
