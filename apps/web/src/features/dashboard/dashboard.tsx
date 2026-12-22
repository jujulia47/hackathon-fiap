import { redirect } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { signOutAction } from '@/features/auth/actions';
import { createServerRepositories } from '@/lib/auth/server';
import { messages } from '@/messages/pt-BR';

const text = messages.dashboard;

export const FIRST_ACCESS_PATH = '/primeiro-acesso';

/** The dashboard of a signed-in guardian. Reads the session: render it inside <Suspense>. */
export async function Dashboard() {
  const { auth, family } = await createServerRepositories();
  // The proxy already redirects signed-out users; this is the authoritative check.
  const user = await auth.getCurrentUser();
  if (!user) redirect('/login');

  const context = await family.getMyContext();
  // An infrastructure error goes to the dashboard's error screen (error.tsx).
  if (!context.ok) throw new Error('Could not read the context of the signed-in user', { cause: context.error });
  // No profile yet: the family is created in the first access.
  if (!context.value) redirect(FIRST_ACCESS_PATH);

  const { profile, family: current } = context.value;
  return (
    <AppShell
      familyName={current.name}
      user={{ name: profile.displayName, avatarColor: profile.avatarColor }}
      signOutAction={signOutAction}
    >
      <h1 className="font-display text-title-xl">{text.greeting(profile.displayName)}</h1>
      <p className="text-body">{text.description}</p>
    </AppShell>
  );
}
