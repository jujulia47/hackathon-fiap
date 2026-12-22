import type { Metadata } from 'next';
import { NewChildScreen } from '@/features/family/components/new-child-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.children.newMetadataTitle };

export default function NewChildPage() {
  return <NewChildScreen />;
}
