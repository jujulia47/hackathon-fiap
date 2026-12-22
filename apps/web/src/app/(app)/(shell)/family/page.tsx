import type { Metadata } from 'next';
import { FamilyScreen } from '@/features/family/components/family-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.family.metadataTitle };

export default function FamilyPage() {
  return <FamilyScreen />;
}
