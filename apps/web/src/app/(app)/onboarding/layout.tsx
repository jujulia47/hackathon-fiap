import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { signOutAction } from '@/features/auth/actions';
import { messages } from '@/messages/pt-BR';

const text = messages.onboarding;

export const metadata: Metadata = { title: text.metadataTitle };

// A simple frame for the first access, without the AppShell (there is no family yet): the app's
// name, a way out and the step in a narrow column.
export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface-page text-ink">
      <header className="flex items-center gap-4 border-b-thin border-line bg-surface-card px-4 py-2">
        <p className="flex-1 truncate font-display text-title-md">{text.appName}</p>
        <form action={signOutAction}>
          <Button type="submit" variant="ghost">
            {text.signOut}
          </Button>
        </form>
      </header>
      <main id="conteudo" className="mx-auto flex w-full max-w-content-narrow flex-col gap-6 px-4 py-6 lg:py-8">
        {children}
      </main>
    </div>
  );
}
