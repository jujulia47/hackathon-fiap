import { Suspense } from 'react';
import { PageTitle } from '@/components/page-title';
import { LoadingState } from '@/components/ui/loading-state';
import { AcceptInviteForm } from '@/features/family/components/accept-invite-form';
import { BackLink } from '@/features/family/components/back-link';
import { OnboardingGate } from '@/features/family/components/onboarding-gate';
import { ONBOARDING_PATH } from '@/features/family/paths';
import { messages } from '@/messages/pt-BR';

const text = messages.onboarding.invite;

export default function OnboardingInvitePage() {
  return (
    <Suspense fallback={<LoadingState label={messages.onboarding.loading} />}>
      <OnboardingGate requires="no-family">
        <BackLink href={ONBOARDING_PATH}>{messages.onboarding.back}</BackLink>
        <div className="flex flex-col gap-2">
          <PageTitle>{text.title}</PageTitle>
          <p className="text-body text-ink-muted">{text.description}</p>
        </div>
        <AcceptInviteForm />
      </OnboardingGate>
    </Suspense>
  );
}
