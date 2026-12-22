import { Suspense } from 'react';
import { LoadingState } from '@/components/ui/loading-state';
import { OnboardingChoice } from '@/features/family/components/onboarding-choice';
import { OnboardingGate } from '@/features/family/components/onboarding-gate';
import { messages } from '@/messages/pt-BR';

export default function OnboardingPage() {
  return (
    // The gate reads the session: it stays inside Suspense (Cache Components).
    <Suspense fallback={<LoadingState label={messages.onboarding.loading} />}>
      <OnboardingGate requires="no-family">
        <OnboardingChoice />
      </OnboardingGate>
    </Suspense>
  );
}
