import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { AppShell } from '@/components/app-shell';
import { LoadingState } from '@/components/ui/loading-state';
import { signOutAction } from '@/features/auth/actions';
import { createServerAuthRepository } from '@/lib/auth/server';
import { messages } from '@/messages/pt-BR';

const text = messages.dashboard;

export const metadata: Metadata = { title: messages.metadata.title };

export default function DashboardPage() {
  return (
    // Reading the session uses cookies: it stays inside Suspense (Cache Components).
    <Suspense fallback={<LoadingState label={text.loading} className="mx-auto w-full max-w-content-wide p-8" />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  // The proxy already redirects signed-out users; this is the authoritative check.
  const user = await (await createServerAuthRepository()).getCurrentUser();
  if (!user) redirect('/login');
  const name = user.displayName ?? user.email;

  // The family name and the avatar color are not read yet: they come with the family's data.
  return (
    <AppShell familyName={messages.appShell.familyFallback} user={{ name }} signOutAction={signOutAction}>
      <h1 className="font-display text-title-xl">{text.greeting(name)}</h1>
      <p className="text-body">{text.description}</p>
    </AppShell>
  );
}
