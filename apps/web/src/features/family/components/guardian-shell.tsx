import type { ReactNode } from 'react';
import { AppShell } from '@/components/app-shell';
import { signOutAction } from '@/features/auth/actions';
import { requireFamily } from '@/features/family/server/guards';

/**
 * The AppShell of a guardian with a family. Without a session the user goes to /login; without a
 * family, to the onboarding. Reads the session: render it inside <Suspense>.
 */
export async function GuardianShell({ children }: { children: ReactNode }) {
  const { profile, family } = await requireFamily();
  return (
    <AppShell
      familyName={family.name}
      user={{ name: profile.displayName, avatarColor: profile.avatarColor }}
      signOutAction={signOutAction}
    >
      {children}
    </AppShell>
  );
}
