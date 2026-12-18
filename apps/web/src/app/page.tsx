import { CORE_VERSION } from '@hackathon/core';
import Link from 'next/link';
import { linkClass } from '@/features/auth/components/form-styles';
import { messages } from '@/messages/pt-BR';

export default function HomePage() {
  return (
    <main className="flex flex-col gap-6 p-8">
      <h1 className="font-display text-title-xl">{messages.home.title}</h1>
      <p className="text-body">{messages.home.description}</p>
      <div aria-hidden="true" className="flex gap-4">
        <div className="size-12 rounded-md bg-primary" />
        <div className="size-12 rounded-md bg-forest" />
        <div className="size-12 rounded-md bg-gold" />
      </div>
      <nav className="flex gap-4 text-body">
        <Link href="/login" className={linkClass}>
          {messages.home.signIn}
        </Link>
        <Link href="/signup" className={linkClass}>
          {messages.home.signUp}
        </Link>
      </nav>
      <p className="text-caption text-ink-muted">
        {messages.home.coreVersion} {CORE_VERSION}
      </p>
    </main>
  );
}
