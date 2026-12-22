import type { Metadata } from 'next';
import { ChildProfile } from '@/features/family/components/child-profile';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.children.profile.metadataTitle };

export default function ChildProfilePage() {
  return <ChildProfile />;
}
