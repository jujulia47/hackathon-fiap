'use client';

import { ErrorScreen } from '@/components/error-screen';
import { messages } from '@/messages/pt-BR';

const text = messages.errorScreen.signedIn;

interface SignedInErrorProps {
  error: unknown;
  retry: () => void;
}

// Shown in place of a screen of the signed-in area when one of its Server Components throws, such
// as the session check when Supabase does not answer. The root layout stays.
export default function SignedInError({ error, retry }: SignedInErrorProps) {
  return <ErrorScreen title={text.title} description={text.description} error={error} retry={retry} />;
}
