import type { Metadata } from 'next';
import { ChildrenList } from '@/features/family/components/children-list';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.children.metadataTitle };

export default function ChildrenPage() {
  return <ChildrenList />;
}
