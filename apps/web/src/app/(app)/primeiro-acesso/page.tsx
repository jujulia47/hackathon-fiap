import type { Metadata } from 'next';
import { Button } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { LoadingState } from '@/components/ui/loading-state';
import { signOutAction } from '@/features/auth/actions';
import { messages } from '@/messages/pt-BR';

const text = messages.firstAccess;

export const metadata: Metadata = { title: text.metadataTitle };

// First access of a user without a family. B2-6 brings the form (create a family or accept an
// invite); for now the title and a loading state, and a way out.
export default function FirstAccessPage() {
  return (
    <main id="conteudo" className="mx-auto flex w-full max-w-content-narrow flex-col gap-6 p-8">
      <Heading level={1} className="font-display text-title-xl">
        {text.title}
      </Heading>
      <LoadingState label={text.loading} />
      <form action={signOutAction}>
        <Button type="submit" variant="ghost">
          {text.signOut}
        </Button>
      </form>
    </main>
  );
}
