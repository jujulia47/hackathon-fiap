import type { Metadata } from 'next';
import { ConfirmationsScreen } from '@/features/confirmations/components/confirmations-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.confirmations.metadataTitle };

// Protected by the proxy like every route outside PUBLIC_PATHS. The queue is live data of the
// signed-in family: read in the browser through RTK Query.
export default function ConfirmationsPage() {
  return <ConfirmationsScreen />;
}
