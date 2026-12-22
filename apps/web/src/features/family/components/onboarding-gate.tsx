import type { ReactNode } from 'react';
import { requireFamily, requireNoFamily } from '@/features/family/server/guards';

/**
 * Server check of each onboarding step. 'no-family': the first steps, whoever already has a family
 * goes to the dashboard. 'family': the children step, which needs the family just created.
 * Reads the session: render it inside <Suspense>.
 */
export async function OnboardingGate({ requires, children }: { requires: 'no-family' | 'family'; children: ReactNode }) {
  if (requires === 'family') await requireFamily();
  else await requireNoFamily();
  return children;
}
