import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingState } from '@/components/ui/loading-state';
import { InviteLanding } from '@/features/family/components/invite-landing';
import { readVisitorState } from '@/features/family/server/guards';
import { messages } from '@/messages/pt-BR';

const text = messages.invitePage;

export const metadata: Metadata = { title: text.metadataTitle };

/** Reads who is visiting (session and family) on the server; the code itself never comes here. */
async function Visitor() {
  return <InviteLanding visitor={await readVisitorState()} />;
}

// Public: the person may not have an account yet. The proxy leaves /invite open.
export default function InvitePage() {
  return (
    <main id="conteudo" className="mx-auto flex w-full max-w-content-narrow flex-col gap-6 px-4 py-8">
      <Suspense fallback={<LoadingState label={text.loading} />}>
        <Visitor />
      </Suspense>
    </main>
  );
}
