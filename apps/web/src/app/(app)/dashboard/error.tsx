'use client';

import { ErrorScreen } from '@/components/error-screen';
import { messages } from '@/messages/pt-BR';

const text = messages.errorScreen.dashboard;

interface DashboardErrorProps {
  error: unknown;
  retry: () => void;
}

// Shown in place of the dashboard when one of its Server Components throws, such as the greeting
// when Supabase does not answer. The root layout stays.
export default function DashboardError({ error, retry }: DashboardErrorProps) {
  return <ErrorScreen title={text.title} description={text.description} error={error} retry={retry} />;
}
