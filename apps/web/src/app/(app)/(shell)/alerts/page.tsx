import type { Metadata } from 'next';
import { AlertsScreen } from '@/features/alerts/components/alerts-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.alerts.metadataTitle };

// Protected by the proxy like every route outside PUBLIC_PATHS. The alerts are live data of the
// signed-in family: read in the browser through RTK Query, kept fresh by the family's channel.
export default function AlertsPage() {
  return <AlertsScreen />;
}
