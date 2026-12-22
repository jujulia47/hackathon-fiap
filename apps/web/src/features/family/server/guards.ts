import type { MyContext } from '@hackathon/core';
import { redirect } from 'next/navigation';
import { createServerRepositories } from '@/lib/auth/server';
import { DASHBOARD_PATH, LOGIN_PATH, ONBOARDING_PATH } from '@/features/family/paths';

/**
 * The signed-in user's context, or null when they have no family yet. Sends signed-out users to
 * /login (the proxy already does; this is the authoritative check). Reads the session: call it
 * from a Server Component inside <Suspense>.
 */
export async function readSignedInContext(): Promise<MyContext | null> {
  const { auth, family } = await createServerRepositories();
  const user = await auth.getCurrentUser();
  if (!user) redirect(LOGIN_PATH);

  const context = await family.getMyContext();
  // An infrastructure error goes to the error screen of the signed-in area (error.tsx).
  if (!context.ok) throw new Error('Could not read the context of the signed-in user', { cause: context.error });
  return context.value;
}

/** For the screens of a family: without one, the user goes to the onboarding. */
export async function requireFamily(): Promise<MyContext> {
  const context = await readSignedInContext();
  if (!context) redirect(ONBOARDING_PATH);
  return context;
}

/** For the first steps of the onboarding: whoever already has a family goes to the dashboard. */
export async function requireNoFamily(): Promise<void> {
  if (await readSignedInContext()) redirect(DASHBOARD_PATH);
}

/** Who opens a public page such as /invite: no redirects, just where the person stands. */
export type VisitorState =
  | { kind: 'signed-out' }
  | { kind: 'no-family' }
  | { kind: 'family'; familyName: string };

export async function readVisitorState(): Promise<VisitorState> {
  const { auth, family } = await createServerRepositories();
  const user = await auth.getCurrentUser();
  if (!user) return { kind: 'signed-out' };
  const context = await family.getMyContext();
  if (!context.ok) throw new Error('Could not read the context of the signed-in user', { cause: context.error });
  return context.value ? { kind: 'family', familyName: context.value.family.name } : { kind: 'no-family' };
}
