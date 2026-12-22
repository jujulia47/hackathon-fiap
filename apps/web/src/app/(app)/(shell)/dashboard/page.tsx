import type { Metadata } from 'next';
import { DashboardHome } from '@/features/family/components/dashboard-home';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.metadata.title };

export default function DashboardPage() {
  return <DashboardHome />;
}
