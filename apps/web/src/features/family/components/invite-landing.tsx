'use client';

import { readInviteCodeFromFragment } from '@hackathon/core';
import { useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { AlertIcon } from '@/components/icons';
import { PageTitle } from '@/components/page-title';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LoadingState } from '@/components/ui/loading-state';
import { DASHBOARD_PATH, ONBOARDING_INVITE_PATH } from '@/features/family/paths';
import {
  clearPendingInviteCode,
  readPendingInviteCode,
  savePendingInviteCode,
  subscribePendingInviteCode,
} from '@/features/family/pending-invite-code';
import type { VisitorState } from '@/features/family/server/guards';
import { messages } from '@/messages/pt-BR';

const text = messages.invitePage;
const noSubscription = () => () => {};
const subscribeToHash = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

/**
 * /invite: the page of the link a guardian sends ({origin}/invite#code=XXXXXXXX). The fragment
 * stays in the browser: this page moves the code to sessionStorage, takes it out of the address,
 * and then sends the person where the invite continues.
 */
export function InviteLanding({ visitor }: { visitor: VisitorState }) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(noSubscription, () => true, () => false);
  const codeInLink = useSyncExternalStore(subscribeToHash, () => readInviteCodeFromFragment(window.location.hash), () => null);
  const storedCode = useSyncExternalStore(subscribePendingInviteCode, readPendingInviteCode, () => null);
  const code = codeInLink ?? storedCode;

  // Keep the code for the next pages and remove it from the address (and so from the history).
  useEffect(() => {
    if (!codeInLink) return;
    savePendingInviteCode(codeInLink);
    window.history.replaceState(window.history.state, '', window.location.pathname);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, [codeInLink]);

  useEffect(() => {
    if (!code) return;
    if (visitor.kind === 'no-family') router.replace(ONBOARDING_INVITE_PATH);
    // Already in a family: the invite has no use here, so it is not kept.
    if (visitor.kind === 'family') clearPendingInviteCode();
  }, [code, visitor.kind, router]);

  if (!hydrated || (code && visitor.kind === 'no-family')) return <LoadingState label={text.loading} />;

  if (visitor.kind === 'family') {
    return (
      <>
        <PageTitle>{text.alreadyTitle}</PageTitle>
        <p className="text-body">{text.alreadyDescription(visitor.familyName)}</p>
        <ButtonLink href={DASHBOARD_PATH} className="self-start">
          {text.goToDashboard}
        </ButtonLink>
      </>
    );
  }

  if (!code) {
    return (
      <EmptyState
        icon={<AlertIcon />}
        headingLevel={1}
        title={text.noCodeTitle}
        description={text.noCodeDescription}
      />
    );
  }

  return (
    <>
      <PageTitle>{text.title}</PageTitle>
      <p className="text-body">{text.description}</p>
      <div className="flex flex-wrap gap-4">
        <ButtonLink href="/signup">{text.signUp}</ButtonLink>
        <ButtonLink href="/login" variant="secondary">
          {text.signIn}
        </ButtonLink>
      </div>
    </>
  );
}
