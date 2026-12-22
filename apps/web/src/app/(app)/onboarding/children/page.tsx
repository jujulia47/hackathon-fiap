import { Suspense } from 'react';
import { LoadingState } from '@/components/ui/loading-state';
import { OnboardingChildren } from '@/features/family/components/onboarding-children';
import { OnboardingGate } from '@/features/family/components/onboarding-gate';
import { messages } from '@/messages/pt-BR';

export default function OnboardingChildrenPage() {
  return (
    <Suspense fallback={<LoadingState label={messages.onboarding.loading} />}>
      <OnboardingGate requires="family">
        <OnboardingChildren />
      </OnboardingGate>
    </Suspense>
  );
}
