import { Suspense } from 'react';
import { PageTitle } from '@/components/page-title';
import { LoadingState } from '@/components/ui/loading-state';
import { BackLink } from '@/features/family/components/back-link';
import { CreateFamilyForm } from '@/features/family/components/create-family-form';
import { OnboardingGate } from '@/features/family/components/onboarding-gate';
import { ONBOARDING_PATH } from '@/features/family/paths';
import { messages } from '@/messages/pt-BR';

export default function OnboardingFamilyPage() {
  return (
    <Suspense fallback={<LoadingState label={messages.onboarding.loading} />}>
      <OnboardingGate requires="no-family">
        <BackLink href={ONBOARDING_PATH}>{messages.onboarding.back}</BackLink>
        <PageTitle>{messages.onboarding.family.title}</PageTitle>
        <CreateFamilyForm />
      </OnboardingGate>
    </Suspense>
  );
}
