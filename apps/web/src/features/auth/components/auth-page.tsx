import type { ReactNode } from 'react';

interface AuthPageProps {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}

/** Layout of the login and sign up pages. */
export function AuthPage({ title, description, children, footer }: AuthPageProps) {
  return (
    // max-w-md: Tailwind's container scale, since the Design System has no layout width token yet.
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 p-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-title-lg">{title}</h1>
        <p className="text-body text-ink-muted">{description}</p>
      </header>
      {children}
      <p className="text-body">{footer}</p>
    </main>
  );
}
