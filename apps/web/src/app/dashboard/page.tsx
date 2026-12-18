import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { signOutAction } from '@/features/auth/actions';
import { primaryButtonClass } from '@/components/interactive-styles';
import { createServerAuthRepository } from '@/lib/auth/server';
import { messages } from '@/messages/pt-BR';

const text = messages.dashboard;

export const metadata: Metadata = { title: messages.metadata.title };

export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 p-6">
      {/* Reading the session uses cookies: it stays inside Suspense (Cache Components). */}
      <Suspense fallback={<p className="text-body text-ink-muted">{text.loading}</p>}>
        <Greeting />
      </Suspense>
      <p className="text-body">{text.description}</p>
      <form action={signOutAction}>
        <button type="submit" className={primaryButtonClass}>
          {text.signOut}
        </button>
      </form>
    </main>
  );
}

async function Greeting() {
  // The proxy already redirects signed-out users; this is the authoritative check.
  const user = await (await createServerAuthRepository()).getCurrentUser();
  if (!user) redirect('/login');
  return <h1 className="font-display text-title-xl">{text.greeting(user.displayName ?? user.email)}</h1>;
}
