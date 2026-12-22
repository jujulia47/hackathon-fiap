import type { ReactNode } from 'react';
import { PageTitle } from '@/components/page-title';

interface AuthPageProps {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}

/** Layout of the login and sign up pages. */
export function AuthPage({ title, description, children, footer }: AuthPageProps) {
  return (
    <main className="mx-auto flex w-full max-w-content-narrow flex-col gap-6 p-6">
      <header className="flex flex-col gap-2">
        {/* PageTitle: after the login, the next screen's title takes the focus. */}
        <PageTitle size="lg">{title}</PageTitle>
        <p className="text-body text-ink-muted">{description}</p>
      </header>
      {children}
      <p className="text-body">{footer}</p>
    </main>
  );
}
